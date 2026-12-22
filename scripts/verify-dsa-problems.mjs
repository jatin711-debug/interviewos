#!/usr/bin/env node
// Verifies every DSA problem in data/dsa/:
//  1. Unique IDs and slugs across all files
//  2. Every problem's reference solutionCode passes 100% of its runWrapper tests under Python 3
//  3. Optional --only <substring> to filter by id/file
import cp from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { stripTypeScriptTypes } from "node:module";

process.emitWarning = () => {};
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DSA_DIR = path.join(ROOT, "data", "dsa");

const onlyArg = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;

function loadTs(file, extraGlobals = {}) {
  let src = fs.readFileSync(file, "utf8");
  const leading = /\s*(?:\/\/[^\n]*|\/\*[\s\S]*?\*\/|import\b[^;]*;)/y;
  let head = "", end = 0;
  for (let m; (m = leading.exec(src)) !== null; end = leading.lastIndex) {
    head += /^\s*import\b/.test(m[0]) ? "\n".repeat((m[0].match(/\n/g) ?? []).length) : m[0];
  }
  src = head + src.slice(end);
  const names = [...src.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
  src = src.replace(/^export (?:default )?/gm, "");
  const code = stripTypeScriptTypes(src);
  const ctx = vm.createContext({ console, ...extraGlobals });
  vm.runInContext(`${code}\n;globalThis.__exports = { ${names.join(", ")} };`, ctx, { filename: file });
  return ctx.__exports;
}

const core = loadTs(path.join(DSA_DIR, "core.ts"));
const files = fs
  .readdirSync(DSA_DIR)
  .filter((f) => f.endsWith(".ts") && !["types.ts", "index-meta.ts", "loader.ts", "safe-wrapper.ts"].includes(f))
  .sort();

const allProblems = [];
for (const file of files) {
  const mod = file === "core.ts" ? core : loadTs(path.join(DSA_DIR, file), { makeProblem: core.makeProblem });
  for (const val of Object.values(mod)) {
    if (Array.isArray(val) && val.length && val[0]?.id && val[0]?.runWrapper) {
      for (const p of val) allProblems.push({ file, problem: p });
    }
  }
}

const ids = new Set();
const slugs = new Set();
let errors = 0;

for (const { file, problem } of allProblems) {
  if (ids.has(problem.id)) {
    console.error(`DUPLICATE ID: ${problem.id} in ${file}`);
    errors++;
  }
  ids.add(problem.id);
  if (slugs.has(problem.slug)) {
    console.error(`DUPLICATE SLUG: ${problem.slug} in ${file}`);
    errors++;
  }
  slugs.add(problem.slug);
}

const targets = onlyArg
  ? allProblems.filter(({ file, problem }) => file.includes(onlyArg) || problem.id.includes(onlyArg))
  : allProblems;

console.log(`Verifying ${targets.length} / ${allProblems.length} DSA problems...`);

// Batch run in a single python3 process via JSON stdin for speed (~1s total!)
const pyRunner = `
import json, sys, io, contextlib, traceback

items = json.loads(sys.stdin.read())
out = []
for item in items:
    buf = io.StringIO()
    err = None
    try:
        ns = {"__name__": "__main__"}
        with contextlib.redirect_stdout(buf):
            exec(item["script"], ns, ns)
    except Exception:
        err = traceback.format_exc()
    text = buf.getvalue()
    s = text.rfind("JSON_OUTPUT_START")
    e = text.rfind("JSON_OUTPUT_END")
    parsed = None
    if s != -1 and e > s:
        try:
            parsed = json.loads(text[s + len("JSON_OUTPUT_START"):e].strip())
        except Exception as ex:
            err = f"Bad JSON: {ex}"
    out.append({"id": item["id"], "file": item["file"], "ok": bool(parsed and parsed.get("allPassed") is True and not err), "err": err, "parsed": parsed})
print(json.dumps(out))
`;

const payload = targets.map(({ file, problem }) => ({
  id: problem.id,
  file,
  script: problem.runWrapper(problem.solutionCode),
}));

const res = cp.spawnSync("python3", ["-c", pyRunner], {
  input: JSON.stringify(payload),
  encoding: "utf8",
  maxBuffer: 20 * 1024 * 1024,
});

if (res.status !== 0) {
  console.error("Python runner failed:", res.stderr);
  process.exit(1);
}

const results = JSON.parse(res.stdout);
for (const r of results) {
  if (!r.ok) {
    errors++;
    console.error(`FAIL [${r.file}] ${r.id}:`, r.err || JSON.stringify(r.parsed));
  }
}

console.log(`Done: ${results.length - errors}/${results.length} passed (${allProblems.length} total problems in bank).`);
process.exit(errors ? 1 : 0);
