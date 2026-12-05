// pnpm bridge — shows whether Codex / Gemini (agy) are running and tails their newest logs.
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const RUNS = ".ai-bridge/runs";
const ago = (ms) => (ms < 60_000 ? `${Math.round(ms / 1000)}s` : `${Math.round(ms / 60_000)}m`) + " ago";

function running(name) {
  try {
    const out = execSync(`tasklist /FI "IMAGENAME eq ${name}" /FO CSV /NH`, { encoding: "utf8" });
    return out.split("\n").filter((l) => l.toLowerCase().includes(name.toLowerCase())).length;
  } catch {
    return 0;
  }
}

console.log("\n=== AI bridge status ===");
console.log(`Codex processes : ${running("codex.exe") || "none"}`);
console.log(`Gemini (agy)    : ${running("agy.exe") || "none"}`);

if (!existsSync(RUNS)) {
  console.log("\n(no runs yet)");
  process.exit(0);
}
const logs = readdirSync(RUNS)
  .filter((f) => /\.(log|jsonl|md)$/.test(f) && !f.endsWith(".prompt.md"))
  .map((f) => ({ f, t: statSync(join(RUNS, f)).mtimeMs }))
  .sort((a, b) => b.t - a.t);

for (const who of ["codex", "gemini"]) {
  const latest = logs.find((l) => l.f.startsWith(who));
  if (!latest) continue;
  const text = readFileSync(join(RUNS, latest.f), "utf8").trimEnd();
  const done = /exit \d+\s*$/.test(text);
  const state = done ? (/exit 0\s*$/.test(text) ? "✅ finished" : "❌ failed") : "🟡 running / no exit line yet";
  console.log(`\n── ${latest.f}  (${state}, updated ${ago(Date.now() - latest.t)})`);
  const tail = text.split("\n").slice(-8).map((l) => (l.length > 160 ? l.slice(0, 160) + "…" : l));
  console.log(tail.join("\n"));
}
console.log("\nAll logs:", logs.map((l) => l.f).join(", "));
