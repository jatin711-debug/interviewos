#!/usr/bin/env node
// Verifies the explanation layer of the Python course (data/python-guides/*.ts).
//
//   node scripts/verify-python-guides.mjs [--only <id>[,<id>...]] [--write] [--partial]
//
// For every Python lesson it checks that a guide exists (--partial: skips missing ones), checks its shape and
// length, runs `simpleCode` under two hash seeds and compares stdout with `simpleOutput` (--write stores it),
// and compiles every mistake snippet, so a `right` example can't contain a syntax error.
import cp from "node:child_process";
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.emitWarning = () => {};
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "data", "python-guides");
const argv = process.argv.slice(2);
const only = argv.includes("--only") ? new Set(argv[argv.indexOf("--only") + 1].split(",")) : null;
const write = argv.includes("--write"), partial = argv.includes("--partial") || Boolean(only);

// The app's extensionless imports ("./types") need resolving when Node loads the files directly.
registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith(".")) for (const end of ["", ".ts", "/index.ts"]) {
    const url = new URL(specifier + end, context.parentURL);
    if (fs.existsSync(url) && fs.statSync(url).isFile()) return next(url.href, context);
  }
  return next(specifier, context);
} });
const { PYTHON_LESSONS } = await import(pathToFileURL(path.join(ROOT, "data", "python-course.ts")).href);

let errors = 0, warnings = 0;
const fail = (id, message) => { errors++; console.log(`  ERROR  ${id}: ${message}`); };
const warn = (id, message) => { warnings++; console.log(`  warn   ${id}: ${message}`); };

const guides = new Map();
for (const file of fs.readdirSync(DIR).filter(name => name.endsWith(".ts") && !["index.ts", "types.ts"].includes(name))) {
  const full = path.join(DIR, file);
  let exports;
  try { exports = await import(pathToFileURL(full).href); }
  catch (error) { if (only) { console.log(`  note   skipped ${file}: ${error.message}`); continue; } throw error; }
  for (const record of Object.values(exports)) for (const [id, guide] of Object.entries(record)) {
    if (guides.has(id)) fail(id, `defined twice (${file})`);
    guides.set(id, { guide, file: full });
  }
}

const text = (value, min = 1) => typeof value === "string" && value.trim().length >= min;
const list = (value, min, max, each = 20) => Array.isArray(value) && value.length >= min && value.length <= max && value.every(item => text(item, each));
const words = value => typeof value === "string" ? value.trim().split(/\s+/).length : Array.isArray(value) ? value.reduce((sum, item) => sum + words(item), 0) : value && typeof value === "object" ? Object.values(value).reduce((sum, item) => sum + words(item), 0) : 0;
const normalize = value => value.replace(/\r\n/g, "\n").trim();

const work = fs.mkdtempSync(path.join(os.tmpdir(), "py-guides-"));
process.on("exit", () => fs.rmSync(work, { recursive: true, force: true }));
let serial = 0;
function python(source, seed) {
  const file = path.join(work, `guide_${serial++}.py`);
  fs.writeFileSync(file, source);
  return new Promise(resolve => cp.execFile("python", [file], { cwd: work, timeout: 20_000, env: { ...process.env, PYTHONUTF8: "1", PYTHONHASHSEED: seed, PYTHONDONTWRITEBYTECODE: "1" } }, (error, stdout, stderr) => resolve({ ok: !error, stdout: normalize(stdout), stderr })));
}
const COMPILE = source => `import ast, sys, textwrap\ntry:\n    compile(textwrap.dedent(${JSON.stringify(source)}), "snippet", "exec", flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)\nexcept SyntaxError as error:\n    sys.exit(f"{error}")\n`;

function writeOutput(file, id, output) {
  const source = fs.readFileSync(file, "utf8");
  const start = source.search(new RegExp(String.raw`^\s*"?${id}"?: \{`, "m"));
  const field = source.indexOf("simpleOutput: `", start);
  if (start < 0 || field < 0) return fail(id, "cannot find a template-literal simpleOutput to fill in");
  const open = field + "simpleOutput: `".length;
  let close = open;
  while (source[close] !== "`" || source[close - 1] === "\\") close++;
  fs.writeFileSync(file, source.slice(0, open) + output.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${") + source.slice(close));
  console.log(`  wrote  ${id}: simpleOutput`);
}

const pendingWrites = [];
async function check(lesson) {
  const { id } = lesson;
  const entry = guides.get(id);
  if (!entry) { if (!partial) fail(id, "no guide"); else if (only) fail(id, "no guide yet"); return; }
  const { guide, file } = entry;
  if (!["Beginner", "Intermediate", "Advanced"].includes(guide.level)) fail(id, "unknown level");
  if (!text(guide.analogy, 60)) fail(id, "analogy is too short");
  if (!list(guide.explain, 4, 7, 60)) fail(id, "explain needs 4-7 paragraphs of 60+ characters");
  if (!list(guide.codeNotes, 3, 7)) fail(id, "codeNotes needs 3-7 items");
  if (!list(guide.exampleNotes, 3, 7)) fail(id, "exampleNotes needs 3-7 items");
  if (!list(guide.takeaways, 3, 6, 10)) fail(id, "takeaways needs 3-6 items");
  if (!list(guide.solutionNotes, 3, 6)) fail(id, "solutionNotes needs 3-6 items");
  if (!text(guide.interview?.question, 10) || !text(guide.interview?.answer, 80)) fail(id, "interview needs a question and a real answer");
  if (!Array.isArray(guide.mistakes) || guide.mistakes.length < 2 || guide.mistakes.length > 5) fail(id, "mistakes needs 2-5 items");
  const prose = words({ ...guide, simpleCode: "", simpleOutput: "", mistakes: guide.mistakes?.map(item => item.text) });
  if (prose < 400) fail(id, `only ${prose} words of explanation`);
  if (prose > 1100) warn(id, `${prose} words; consider trimming`);
  if (/—/.test(JSON.stringify(guide))) warn(id, "contains an em dash");
  if (guide.simpleCode.trim().split("\n").length > 45) warn(id, "simpleCode is longer than 45 lines");
  if (guide.simpleCode.trim() === lesson.code.trim()) fail(id, "simpleCode repeats the lesson's example");
  for (const [index, mistake] of (guide.mistakes ?? []).entries()) {
    if (!text(mistake.text, 30)) fail(id, `mistake ${index + 1} needs an explanation`);
    if (Boolean(mistake.wrong) !== Boolean(mistake.right)) fail(id, `mistake ${index + 1}: give both wrong and right, or neither`);
    if (mistake.right) { const run = await python(COMPILE(mistake.right), "1"); if (!run.ok) fail(id, `mistake ${index + 1}: "right" does not compile: ${run.stderr.trim()}`); }
  }
  const [first, second] = await Promise.all([python(guide.simpleCode, "1"), python(guide.simpleCode, "4242")]);
  if (!first.ok) return fail(id, `simpleCode failed:\n${first.stderr.split("\n").slice(-8).join("\n")}`);
  if (first.stdout !== second.stdout) return fail(id, "simpleCode output changes between runs");
  if (normalize(guide.simpleOutput) !== first.stdout) {
    if (write) pendingWrites.push([file, id, first.stdout]);
    else fail(id, `simpleOutput differs.\n--- expected ---\n${normalize(guide.simpleOutput)}\n--- actual ---\n${first.stdout}`);
  }
}

const queue = PYTHON_LESSONS.filter(lesson => !only || only.has(lesson.id));
const total = queue.length;
await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.availableParallelism() - 1)) }, async () => { while (queue.length) await check(queue.shift()); }));
for (const args of pendingWrites) writeOutput(...args);
const known = new Set(PYTHON_LESSONS.map(lesson => lesson.id));
for (const id of guides.keys()) if (!known.has(id)) fail(id, "guide for a lesson that does not exist");
for (const id of only ?? []) if (!known.has(id)) fail(id, "no such lesson");
console.log(`\nChecked ${total} lessons: ${errors} errors, ${warnings} warnings.`);
process.exit(errors ? 1 : 0);
