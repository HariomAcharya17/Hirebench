import { PROBLEMS } from "@/lib/server/problems";
import { runCode } from "@/lib/server/runner";
import { SOLUTIONS } from "./solutions";

let bad = 0;
for (const p of PROBLEMS) {
  for (const lang of ["javascript", "python"] as const) {
    const t = performance.now();
    const r = await runCode(p, lang, SOLUTIONS[p.id]![lang], "submit");
    const ms = Math.round(performance.now() - t);
    const fails = r.tests.filter((x) => !x.passed).map((x) => `#${x.index}:${x.error}`);
    if (r.passed !== r.total) bad++;
    console.log(`${p.id.padEnd(20)} ${lang.padEnd(10)} ${r.passed}/${r.total} ${ms}ms ${fails.join(" ")} ${r.fatal ?? ""}`);
  }
}
process.exit(bad ? 1 : 0);
