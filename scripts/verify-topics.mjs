#!/usr/bin/env node
// Verifies the CS fundamentals guides, Databases topics, system design case studies and flashcards.
//
//   node scripts/verify-topics.mjs [--only <id>[,<id>...]] [--write]
//
// CS and Databases topics: checks the shape and length, runs each example (python, go, rust, or sql on SQLite) and
// compares stdout with `output` (--write stores it). Case studies: every part of the rubric is present.
// Flashcards: unique ids, known categories, sensible lengths. Diagrams are rendered by the browser, not here.
import cp from "node:child_process";
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.emitWarning = () => {};
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const only = argv.includes("--only") ? new Set(argv[argv.indexOf("--only") + 1].split(",")) : null;
const write = argv.includes("--write");

registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith(".")) for (const end of ["", ".ts", "/index.ts"]) {
    const url = new URL(specifier + end, context.parentURL);
    if (fs.existsSync(url) && fs.statSync(url).isFile()) return next(url.href, context);
  }
  return next(specifier, context);
} });
/** Exports of every .ts file in a folder. With --only, a file another author is still writing is skipped. */
async function load(folder) {
  const found = [];
  const dir = path.join(ROOT, folder);
  for (const name of fs.readdirSync(dir).filter(name => name.endsWith(".ts") && !["types.ts", "index.ts"].includes(name)).sort()) {
    const file = path.join(dir, name);
    try { found.push({ file, exports: await import(pathToFileURL(file).href) }); }
    catch (error) { if (!only) throw error; console.log(`  note   skipped ${name}: ${error.message.split("\n")[0]}`); }
  }
  return found;
}

let errors = 0, warnings = 0;
const fail = (id, message) => { errors++; console.log(`  ERROR  ${id}: ${message}`); };
const warn = (id, message) => { warnings++; console.log(`  warn   ${id}: ${message}`); };
const text = (value, min = 1) => typeof value === "string" && value.trim().length >= min;
const list = (value, min, max, each = 10) => Array.isArray(value) && value.length >= min && value.length <= max && value.every(item => text(item, each));
const words = value => typeof value === "string" ? value.trim().split(/\s+/).length : Array.isArray(value) ? value.reduce((sum, item) => sum + words(item), 0) : value && typeof value === "object" ? Object.values(value).reduce((sum, item) => sum + words(item), 0) : 0;
const normalize = value => value.replace(/\r\n/g, "\n").trim();
const wanted = id => !only || only.has(id);
const seen = new Set();
const unique = id => { if (seen.has(id)) fail(id, "id used twice"); seen.add(id); };

const work = fs.mkdtempSync(path.join(os.tmpdir(), "topics-"));
process.on("exit", () => fs.rmSync(work, { recursive: true, force: true }));
const exec = (command, args, options = {}) => new Promise(resolve => cp.execFile(command, args, { cwd: work, timeout: 60_000, ...options }, (error, stdout, stderr) => resolve({ ok: !error, stdout: normalize(stdout), stderr: String(stderr).trim() })));
const SQL_RUNNER = `import sqlite3, sys
db = sqlite3.connect(":memory:", isolation_level=None)
statement = ""
for line in open(sys.argv[1], encoding="utf-8"):
    statement += line
    if sqlite3.complete_statement(statement):
        cursor = db.execute(statement)
        if cursor.description:
            print(" | ".join(column[0] for column in cursor.description))
            for row in cursor: print(" | ".join("NULL" if value is None else str(value) for value in row))
            print()
        statement = ""
if statement.strip() and not all(l.strip().startswith("--") or not l.strip() for l in statement.splitlines()): sys.exit("The last statement has no semicolon")
`;
fs.writeFileSync(path.join(work, "run_sql.py"), SQL_RUNNER);

async function runExample(id, { language, code }) {
  const dir = path.join(work, id);
  fs.mkdirSync(dir, { recursive: true });
  const put = name => { const file = path.join(dir, name); fs.writeFileSync(file, code); return file; };
  if (language === "python") {
    const file = put("main.py");
    const [a, b] = await Promise.all(["1", "4242"].map(seed => exec("python3", [file], { env: { ...process.env, PYTHONHASHSEED: seed, PYTHONUTF8: "1" } })));
    return a.ok && a.stdout !== b.stdout ? { ok: false, stderr: "output changes between runs" } : a;
  }
  if (language === "sql") return exec("python3", [path.join(work, "run_sql.py"), put("main.sql")]);
  const binary = path.join(dir, "main");
  if (language === "go") {
    const file = put("main.go");
    const [vet, format, build] = await Promise.all([exec("go", ["vet", file]), exec("gofmt", ["-l", file]), exec("go", ["build", "-o", binary, file])]);
    if (!build.ok || !vet.ok) return { ok: false, stderr: build.stderr || vet.stderr };
    if (format.stdout) warn(id, "example is not gofmt-formatted");
  } else {
    const build = await exec("rustc", ["--edition", "2024", "-D", "warnings", "-o", binary, put("main.rs")]);
    if (!build.ok) return build;
  }
  const runs = [await exec(binary, []), await exec(binary, []), await exec(binary, [])];
  return runs.some(run => run.stdout !== runs[0].stdout) ? { ok: false, stderr: "output changes between runs" } : runs[0];
}

const writes = [];
function storeOutput(file, id, output) {
  const source = fs.readFileSync(file, "utf8");
  const start = source.search(new RegExp(String.raw`\bid: "${id}"`));
  const field = source.indexOf("output: `", start);
  if (start < 0 || field < 0) return fail(id, "needs `output: ``` (an empty template literal) after its id so --write can fill it in");
  const open = field + "output: `".length;
  let close = open;
  while (source[close] !== "`" || source[close - 1] === "\\") close++;
  fs.writeFileSync(file, source.slice(0, open) + output.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${") + source.slice(close));
  console.log(`  wrote  ${id}: output`);
}

function checkQuestions(id, questions) {
  if (!Array.isArray(questions) || questions.length < 2 || questions.length > 5) return fail(id, "needs 2-5 interview questions");
  for (const { question, answer } of questions) if (!text(question, 15) || !text(answer, 150)) fail(id, `interview question needs a fuller answer: ${question}`);
}

async function checkTopic(topic, file) {
  const { id, guide } = topic;
  if (!guide) return fail(id, "no guide");
  if (!text(topic.title, 5) || !text(topic.summary, 40)) fail(id, "needs a title and a summary");
  if (!["Beginner", "Intermediate", "Advanced"].includes(guide.level)) fail(id, "unknown level");
  if (!text(guide.analogy, 80)) fail(id, "analogy is too short");
  if (!list(guide.explain, 3, 6, 80)) fail(id, "explain needs 3-6 paragraphs of 80+ characters");
  if (!list(guide.mistakes, 2, 4, 40)) fail(id, "mistakes needs 2-4 items");
  if (!list(guide.takeaways, 3, 5)) fail(id, "takeaways needs 3-5 items");
  if (!list(guide.example?.notes, 2, 6)) fail(id, "example needs 2-6 notes");
  checkQuestions(id, topic.interviewQuestions);
  const prose = JSON.stringify(topic, (key, value) => ["code", "output", "mermaidDiagram"].includes(key) ? undefined : value);
  const count = words(JSON.parse(prose));
  if (count < 500) fail(id, `only ${count} words`);
  if (count > 1300) warn(id, `${count} words; consider trimming`);
  if (/—/.test(prose)) fail(id, "contains an em dash");
  const { example } = guide;
  if (["postgres", "text"].includes(example.language)) { if (example.output) fail(id, `${example.language} examples are not run, so leave out output`); return; }
  const run = await runExample(id, example);
  if (!run.ok) return fail(id, `example failed:\n${run.stderr.split("\n").slice(-12).join("\n")}`);
  if (normalize(example.output ?? "") === run.stdout) return;
  if (write) writes.push([file, id, run.stdout]);
  else fail(id, `output differs.\n--- expected ---\n${normalize(example.output ?? "")}\n--- actual ---\n${run.stdout}`);
}

const jobs = [];
const topics = { "data/cs-guides": 0, "data/db-topics": 0 };
for (const folder of Object.keys(topics)) for (const { file, exports } of await load(folder)) for (const group of Object.values(exports)) {
  if (!Array.isArray(group)) continue;
  for (const topic of group) {
    unique(topic.id);
    if (!wanted(topic.id)) continue;
    topics[folder]++;
    jobs.push(() => checkTopic(topic, file));
  }
}
await Promise.all(Array.from({ length: 2 }, async () => { while (jobs.length) await jobs.shift()(); }));
for (const args of writes) storeOutput(...args);

let studies = 0;
for (const { exports } of await load("data/hld/case_studies")) for (const study of Object.values(exports)) {
  if (!study?.rubric) continue; // shared helpers
  unique(study.id);
  if (!wanted(study.id)) continue;
  studies++;
  const { rubric } = study, { id } = study;
  if (!list(rubric.functionalRequirements, 3, 8) || !list(rubric.nonFunctionalRequirements, 3, 8)) fail(id, "needs 3-8 functional and non-functional requirements");
  if (rubric.apiDesign.length < 3) fail(id, "needs at least 3 API entries");
  if (rubric.dbSchema.length < 2) fail(id, "needs at least 2 tables");
  if (rubric.deepDiveAndBottlenecks.length < 4) fail(id, "needs at least 4 deep dives");
  for (const item of rubric.deepDiveAndBottlenecks) if (!text(item.problem, 60) || !text(item.solution, 120)) fail(id, `deep dive "${item.topic}" is too thin`);
  if (!list(rubric.tradeOffs, 3, 8, 60)) fail(id, "needs 3-8 trade-offs");
  if (!Array.isArray(rubric.followUpQuestions) || rubric.followUpQuestions.length < 3) fail(id, "needs at least 3 follow-up questions");
}

let cards = 0;
const { FLASHCARDS } = only ? { FLASHCARDS: [] } : await import(pathToFileURL(path.join(ROOT, "data", "cs_fundamentals.ts")).href);
const cardSets = only ? (await load("data/flashcards")).flatMap(({ exports }) => Object.values(exports).flat()) : FLASHCARDS;
const cardIds = new Set();
for (const card of cardSets) {
  if (cardIds.has(card.id)) fail(card.id, "flashcard id used twice");
  cardIds.add(card.id);
  if (only && !only.has(card.category) && !only.has(card.id)) continue;
  cards++;
  if (!text(card.question, 10) || !text(card.answer, 30) || !text(card.explanation, 20)) fail(card.id, "needs a question, an answer and an explanation");
  if (words(card.answer) > 110) warn(card.id, `answer is ${words(card.answer)} words; a card should be quick to recall`);
  if (!["Easy", "Medium", "Hard"].includes(card.difficulty)) fail(card.id, "unknown difficulty");
}
console.log(`\nChecked ${topics["data/cs-guides"]} CS guides, ${topics["data/db-topics"]} database topics, ${studies} case studies, ${cards} flashcards: ${errors} errors, ${warnings} warnings.`);
process.exit(errors ? 1 : 0);
