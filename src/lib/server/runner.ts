import "server-only";
import { spawn } from "node:child_process";
import path from "node:path";
import type { CodingResult, TestOutcome } from "@/lib/types";
import { formatArgs, type Problem, type TestCase } from "./problems";

export type Language = "javascript" | "python";
export const LANGUAGES: Language[] = ["javascript", "python"];

const MAX_CODE = 50_000;
const MAX_PARALLEL = Number(process.env.CODE_RUNNER_CONCURRENCY || 2);

// A small queue so a burst of submissions can't start dozens of sandboxes at once.
let running = 0;
const waiting: (() => void)[] = [];
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>((r) => waiting.push(r));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

interface Line {
  i?: number;
  ok?: boolean;
  value?: unknown;
  error?: string;
  logs?: string;
  ms?: number;
  tle?: boolean;
  done?: boolean;
  fatal?: string;
}

function sandbox(language: Language, code: string, entry: string, tests: TestCase[], perTestMs: number): Promise<{ lines: Line[]; killed: boolean }> {
  const root = process.cwd();
  const script = path.join(root, "runner", "sandbox.mjs");
  const args = [
    "--permission",
    `--allow-fs-read=${path.join(root, "runner")}${path.sep}*`,
    `--allow-fs-read=${path.join(root, "node_modules")}${path.sep}*`,
    "--max-old-space-size=256",
    "--disallow-code-generation-from-strings",
    script,
  ];
  // Python pays a one-off start-up cost of about a second.
  const wallMs = Math.min(30_000, (language === "python" ? 4000 : 1500) + perTestMs * tests.length);

  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      cwd: path.join(root, "runner"),
      env: {} as NodeJS.ProcessEnv, // no secrets inside the sandbox
      stdio: ["pipe", "pipe", "pipe"],
    });
    const lines: Line[] = [];
    let buf = "";
    let killed = false;
    let outBytes = 0;
    const timer = setTimeout(() => {
      killed = true;
      child.kill("SIGKILL");
    }, wallMs);
    child.stdout.on("data", (chunk: Buffer) => {
      outBytes += chunk.length;
      if (outBytes > 2_000_000) {
        killed = true;
        child.kill("SIGKILL");
        return;
      }
      buf += chunk.toString("utf8");
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const raw = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        try {
          lines.push(JSON.parse(raw));
        } catch {
          /* ignore stray output */
        }
      }
    });
    child.stderr.on("data", () => {});
    child.on("close", () => {
      clearTimeout(timer);
      resolve({ lines, killed });
    });
    child.on("error", () => {
      clearTimeout(timer);
      resolve({ lines, killed: true });
    });
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify({ language, code, entry, tests: tests.map((t) => ({ args: t.args })), perTestMs }));
  });
}

function canonical(v: unknown, mode: Problem["compare"]): unknown {
  if (mode === "sorted" && Array.isArray(v)) return [...v].map((x) => JSON.stringify(x)).sort();
  return v;
}

export function sameAnswer(actual: unknown, expected: unknown, mode: Problem["compare"]): boolean {
  if (mode === "float" && typeof actual === "number" && typeof expected === "number") return Math.abs(actual - expected) <= 1e-6;
  return JSON.stringify(canonical(actual, mode)) === JSON.stringify(canonical(expected, mode));
}

const short = (s: string, n = 300) => (s.length > n ? s.slice(0, n) + "…" : s);

/**
 * Runs code against sample tests ("run") or samples plus hidden tests ("submit").
 * Hidden tests report only pass/fail and the kind of failure, never their input.
 */
export async function runCode(problem: Problem, language: Language, code: string, kind: "run" | "submit"): Promise<CodingResult> {
  if (!LANGUAGES.includes(language)) return { passed: 0, total: 0, tests: [], fatal: "Unsupported language." };
  if (code.length > MAX_CODE) return { passed: 0, total: 0, tests: [], fatal: "Code is too long (50,000 characters max)." };

  const samples = problem.samples;
  const tests = kind === "run" ? samples : [...samples, ...problem.hidden()];
  const entry = language === "python" ? `${problem.entry.python}|${problem.entry.javascript}` : problem.entry.javascript;

  const { lines, killed } = await slot(() => sandbox(language, code, entry, tests, problem.perTestMs));
  const fatal = lines.find((l) => l.fatal)?.fatal;
  const byIndex = new Map(lines.filter((l) => typeof l.i === "number").map((l) => [l.i!, l]));

  const outcomes: TestOutcome[] = tests.map((t, index) => {
    const hidden = index >= samples.length;
    const line = byIndex.get(index);
    let passed = false;
    let error: string | undefined;
    let actual: string | undefined;
    if (!line) error = killed ? "Time limit exceeded" : fatal ? "Did not run" : "No result";
    else if (!line.ok) error = line.tle ? "Time limit exceeded" : line.error || "Runtime error";
    else {
      actual = JSON.stringify(line.value);
      passed = sameAnswer(line.value, t.expected, problem.compare);
      if (!passed) error = "Wrong answer";
    }
    if (hidden) {
      // Keep hidden inputs secret; reduce errors to their category.
      const category = !error ? undefined : /time limit/i.test(error) ? "Time limit exceeded" : error === "Wrong answer" ? "Wrong answer" : "Runtime error";
      return { index, hidden, passed, error: category, ms: line?.ms };
    }
    return {
      index,
      hidden,
      passed,
      input: short(formatArgs(problem, t.args), 500),
      expected: short(JSON.stringify(t.expected)),
      actual: actual === undefined ? undefined : short(actual),
      error,
      logs: line?.logs || undefined,
      ms: line?.ms,
    };
  });

  return {
    passed: outcomes.filter((o) => o.passed).length,
    total: outcomes.length,
    tests: outcomes,
    fatal: fatal ? short(fatal) : undefined,
  };
}
