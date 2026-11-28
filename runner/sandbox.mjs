// Code sandbox for the coding round.
//
// The app starts this file in a separate Node process with the permission
// model switched on (no file writes, no child processes, no workers, read
// access only to this folder and node_modules) and an empty environment, so
// no secrets are reachable. Candidate code never runs in Node itself:
//   - JavaScript runs inside QuickJS compiled to WebAssembly, which has no
//     file, network or process access at all.
//   - Python runs inside Pyodide (CPython compiled to WebAssembly). The
//     modules that bridge Python to JavaScript are removed before the
//     candidate's code runs.
// The parent process enforces a wall-clock limit and kills this process if
// it is exceeded.
//
// Input (stdin, JSON): { language, code, entry, tests: [{ args }], perTestMs }
// Output (stdout): one JSON line per test, then {"done":true}.

const MAX_LOG = 4000;

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (c) => (data += c));
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", reject);
  });
}

const emit = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");

function clip(s) {
  return s.length > MAX_LOG ? s.slice(0, MAX_LOG) + "\n… output truncated" : s;
}

async function runJavaScript({ code, entry, tests, perTestMs }) {
  const { getQuickJS, shouldInterruptAfterDeadline } = await import("quickjs-emscripten");
  const QuickJS = await getQuickJS();

  for (let i = 0; i < tests.length; i++) {
    const runtime = QuickJS.newRuntime();
    runtime.setMemoryLimit(64 * 1024 * 1024);
    runtime.setMaxStackSize(1024 * 1024);
    const vm = runtime.newContext();
    let logs = "";
    const started = performance.now();
    try {
      const log = vm.newFunction("log", (...handles) => {
        const parts = handles.map((h) => {
          const v = vm.dump(h);
          return typeof v === "string" ? v : JSON.stringify(v);
        });
        if (logs.length < MAX_LOG) logs += parts.join(" ") + "\n";
      });
      const consoleObj = vm.newObject();
      vm.setProp(consoleObj, "log", log);
      vm.setProp(consoleObj, "error", log);
      vm.setProp(consoleObj, "info", log);
      vm.setProp(vm.global, "console", consoleObj);
      consoleObj.dispose();
      log.dispose();

      runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + perTestMs));
      const source = `${code}
;(() => {
  if (typeof ${entry} !== "function") throw new Error("Define a function named ${entry}.");
  const __r = ${entry}(...${JSON.stringify(tests[i].args)});
  return JSON.stringify(__r === undefined ? null : __r);
})()`;
      const result = vm.evalCode(source, "solution.js");
      const ms = Math.round(performance.now() - started);
      if (result.error) {
        const err = vm.dump(result.error);
        result.error.dispose();
        const message =
          err && typeof err === "object" ? `${err.name ?? "Error"}: ${err.message ?? ""}`.trim() : String(err);
        const timedOut = /interrupted/i.test(message);
        emit({ i, ok: false, error: timedOut ? "Time limit exceeded" : message, logs: clip(logs), ms, tle: timedOut });
      } else {
        const value = vm.dump(result.value);
        result.value.dispose();
        emit({ i, ok: true, value: JSON.parse(value), logs: clip(logs), ms });
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      emit({
        i,
        ok: false,
        error: /memory/i.test(message) ? "Memory limit exceeded" : message,
        logs: clip(logs),
        ms: Math.round(performance.now() - started),
      });
    } finally {
      vm.dispose();
      runtime.dispose();
    }
  }
}

const PY_LOCKDOWN = `
import sys
_blocked = ("js", "pyodide", "_pyodide", "_pyodide_core", "pyodide_js", "micropip")
for _name in list(sys.modules):
    if _name.split(".")[0] in _blocked:
        sys.modules[_name] = None
for _name in _blocked:
    sys.modules[_name] = None
sys.meta_path[:] = [f for f in sys.meta_path if not type(f).__module__.split(".")[0] in _blocked]
del _name, _blocked
`;

const PY_HARNESS = `
import json, copy, time, io, contextlib, traceback
def __hb_run(__src, __entry, __args_json):
    __ns = {"__name__": "solution"}
    __buf = io.StringIO()
    __t = time.perf_counter()
    try:
        with contextlib.redirect_stdout(__buf):
            exec(compile(__src, "solution.py", "exec"), __ns)
            __names = __entry.split("|")
            __fn = next((__ns[n] for n in __names if callable(__ns.get(n))), None)
            if __fn is None and "Solution" in __ns:
                __inst = __ns["Solution"]()
                __fn = next((getattr(__inst, n) for n in __names if callable(getattr(__inst, n, None))), None)
            if not callable(__fn):
                raise NameError("Define a function named " + __names[0] + ".")
            __res = __fn(*json.loads(__args_json))
        return json.dumps({"ok": True, "value": json.dumps(__res), "logs": __buf.getvalue(), "ms": round((time.perf_counter() - __t) * 1000)})
    except BaseException as __e:
        __tb = traceback.format_exception_only(type(__e), __e)
        return json.dumps({"ok": False, "error": "".join(__tb).strip(), "logs": __buf.getvalue(), "ms": round((time.perf_counter() - __t) * 1000)})
`;

async function runPython({ code, entry, tests }) {
  // Pyodide's Node file-system glue reads open() flags through
  // process.binding, which the permission model blocks. Hand it the same
  // constants from the public fs module instead.
  const { constants } = await import("node:fs");
  process.binding = (name) => {
    if (name === "constants") return { fs: constants };
    throw new Error(`process.binding("${name}") is not available`);
  };
  const { loadPyodide } = await import("pyodide");
  const py = await loadPyodide({ stdout: () => {}, stderr: () => {} });
  // Cut the bridges back to JavaScript before any candidate code runs.
  py.runPython(PY_HARNESS);
  const run = py.globals.get("__hb_run");
  py.runPython(PY_LOCKDOWN);
  for (const key of ["fetch", "WebSocket", "XMLHttpRequest", "EventSource"]) {
    try {
      delete globalThis[key];
    } catch {
      /* ignore */
    }
  }
  for (let i = 0; i < tests.length; i++) {
    const out = JSON.parse(run(code, entry, JSON.stringify(tests[i].args)));
    if (out.ok) {
      emit({ i, ok: true, value: JSON.parse(out.value), logs: clip(out.logs), ms: out.ms });
    } else {
      emit({ i, ok: false, error: out.error, logs: clip(out.logs), ms: out.ms });
    }
  }
  run.destroy();
}

try {
  const input = JSON.parse(await readStdin());
  if (input.language === "javascript") await runJavaScript(input);
  else if (input.language === "python") await runPython(input);
  else throw new Error("Unsupported language");
  emit({ done: true });
} catch (e) {
  emit({ fatal: e instanceof Error ? e.message : String(e) });
}
// Output to a pipe is written asynchronously: exit only once it has all been flushed.
process.stdout.write("", () => process.exit(0));
