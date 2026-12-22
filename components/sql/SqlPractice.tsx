"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Circle, Gauge, Lightbulb, Search, Target, Trophy } from "lucide-react";
import { PythonChallenge } from "@/components/PythonChallenge";
import { SqlSchemaView } from "@/components/sql/SqlSchemaView";
import { SQL_CHALLENGES } from "@/data/sql-challenges";
import { buildSqlChallengeScript, type SqlChallenge, type SqlDifficulty } from "@/lib/sql-challenge";
import type { ProblemProgress, UserState } from "@/lib/storage";
import { apiFetch } from "@/lib/local-api";

const panel = "rounded-2xl border border-line bg-panel";
const DIFFICULTIES: SqlDifficulty[] = ["Easy", "Medium", "Hard"];
const IDS = new Set(SQL_CHALLENGES.map(challenge => challenge.id));
/** Progress lives in the workspace's `progress` map under this key; DSA counts only read DSA problem ids. */
const progressKey = (id: string) => `sql:${id}`;
const draftKey = (id: string) => `interviewos:sql-practice:draft:v1:${id}`;

const DIFFICULTY_STYLE: Record<SqlDifficulty, string> = {
  Easy: "bg-accent/10 text-accent",
  Medium: "bg-warn/10 text-warn",
  Hard: "bg-danger/10 text-danger",
};

type Solved = Record<string, ProblemProgress>;

function readSolved(progress: Record<string, ProblemProgress> | undefined): Solved {
  const solved: Solved = {};
  for (const challenge of SQL_CHALLENGES) {
    const entry = progress?.[progressKey(challenge.id)];
    if (entry?.solved) solved[challenge.id] = entry;
  }
  return solved;
}

/** Renders `code` spans written with backticks in challenge text. */
function Rich({ text }: { text: string }) {
  return <>{text.split(/`([^`]+)`/).map((part, index) => index % 2
    ? <code key={index} className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[0.86em] text-accent-soft">{part}</code>
    : <Fragment key={index}>{part}</Fragment>)}</>;
}

function DifficultyBadge({ difficulty }: { difficulty: SqlDifficulty }) {
  return <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${DIFFICULTY_STYLE[difficulty]}`}>{difficulty}</span>;
}

function setUrl(id: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("tab", "sql");
  url.searchParams.set("sql", id);
  window.history.replaceState(null, "", url);
}

export function SqlPractice() {
  const [selectedId, setSelectedId] = useState(SQL_CHALLENGES[0].id);
  const [solved, setSolved] = useState<Solved>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState<SqlDifficulty | "All">("All");
  const [hintOpen, setHintOpen] = useState(false);
  const problemRef = useRef<HTMLElement>(null);
  const solvedRef = useRef(solved);
  solvedRef.current = solved;

  useEffect(() => {
    let cancelled = false;
    const requested = new URLSearchParams(window.location.search).get("sql");
    const deepLinked = requested && IDS.has(requested) ? requested : undefined;
    if (deepLinked) setSelectedId(deepLinked);
    (async () => {
      try {
        const response = await apiFetch("/api/state");
        if (!response.ok) throw new Error("Unable to load progress.");
        const progress = readSolved((await response.json() as UserState).progress);
        if (cancelled) return;
        setSolved(progress);
        if (!deepLinked) setSelectedId((SQL_CHALLENGES.find(challenge => !progress[challenge.id]) ?? SQL_CHALLENGES[0]).id);
      } catch {
        if (!cancelled) setError("Could not load your saved SQL progress. Solutions you submit now may not be saved. Reload the page to try again.");
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const index = SQL_CHALLENGES.findIndex(challenge => challenge.id === selectedId);
  const selected: SqlChallenge = SQL_CHALLENGES[index] ?? SQL_CHALLENGES[0];
  const solvedCount = SQL_CHALLENGES.filter(challenge => solved[challenge.id]).length;
  const percentage = Math.round(solvedCount / SQL_CHALLENGES.length * 100);
  const nextUnsolved = SQL_CHALLENGES.find(challenge => !solved[challenge.id]);
  const progress = solved[selected.id];
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return SQL_CHALLENGES.filter(challenge => (difficulty === "All" || challenge.difficulty === difficulty)
      && `${challenge.title} ${challenge.topic}`.toLowerCase().includes(needle));
  }, [query, difficulty]);

  function select(id: string, scroll = true) {
    setSelectedId(id); setHintOpen(false); setUrl(id);
    if (scroll) requestAnimationFrame(() => problemRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  async function markSolved(id: string, code: string) {
    const previous = solvedRef.current;
    const solvedAt = previous[id]?.solvedAt ?? new Date().toISOString();
    setSolved({ ...previous, [id]: { ...previous[id], solved: true, solvedAt, userCode: code } });
    try {
      const response = await apiFetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ progress: { [progressKey(id)]: { solved: true, solvedAt, userCode: code } } }),
      });
      const data = await response.json() as { error?: string; state?: UserState };
      if (!response.ok || !data.state) throw new Error(data.error || "Unable to save progress.");
      setSolved(readSolved(data.state.progress)); setError("");
    } catch {
      setSolved(previous);
      setError("You solved it, but your progress could not be saved. Your browser storage may be full or blocked. Run the checks again to retry.");
    }
  }

  const byDifficulty = DIFFICULTIES.map(level => {
    const all = SQL_CHALLENGES.filter(challenge => challenge.difficulty === level);
    return { level, total: all.length, done: all.filter(challenge => solved[challenge.id]).length };
  });

  return <div className="space-y-5">
    <header className="rounded-2xl border border-line bg-panel p-6 sm:p-7">
      <div className="relative flex flex-col justify-between gap-6 xl:flex-row xl:items-end">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-[-0.04em] text-ink ">SQL practice</h2>
          <p className="mt-3 text-sm leading-6 text-body">Backend interviews often include a live SQL round. Each check runs your query on a fresh SQLite database, including hidden edge cases with NULLs, ties, duplicates and empty tables, and compares your rows with a reference answer. In the indexing challenges you write the DDL instead, and the checks read the query plan.</p>
          {loaded && nextUnsolved && <button onClick={() => { setQuery(""); setDifficulty("All"); select(nextUnsolved.id); }} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover">{solvedCount ? "Next unsolved" : "Start practicing"}<ArrowRight className="h-4 w-4" /></button>}
        </div>
        <div className="w-full max-w-sm rounded-xl border border-line-strong bg-sunken p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-subtle">Challenges solved</p>
              <p className="mt-1 text-2xl font-semibold text-ink">{loaded ? solvedCount : "—"}<span className="text-sm font-normal text-faint"> / {SQL_CHALLENGES.length} solved</span></p>
            </div>
            <span className="rounded-lg bg-accent/10 px-2.5 py-1 text-sm font-semibold text-accent">{loaded ? percentage : 0}%</span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-tint-strong" role="progressbar" aria-label="SQL challenges solved" aria-valuemin={0} aria-valuemax={SQL_CHALLENGES.length} aria-valuenow={solvedCount}><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${loaded ? percentage : 0}%` }} /></div>
          <p className="mt-3 text-xs text-subtle">{byDifficulty.map(item => `${item.level} ${loaded ? item.done : "—"}/${item.total}`).join(" · ")}</p>
        </div>
      </div>
    </header>

    {error && <div role="alert" className="rounded-lg border border-warn-line bg-warn-bg px-4 py-3 text-sm text-warn">{error}</div>}

    <div className="grid items-start gap-5 xl:grid-cols-[310px_minmax(0,1fr)]">
      <aside className={`${panel} min-w-0 p-4`} aria-label="SQL problems">
        <div className="flex items-center justify-between">
          <div><h3 className="text-sm font-semibold text-ink">Problems</h3><p className="mt-1 text-xs text-faint">{SQL_CHALLENGES.length} challenges · interview difficulty</p></div>
          <Gauge className="h-5 w-5 text-accent-soft" />
        </div>
        <label className="relative mt-4 block"><span className="sr-only">Search problems</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-faint" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search title or topic…" className="w-full rounded-lg border border-line-strong bg-sunken py-2.5 pl-9 pr-3 text-sm text-ink outline-none placeholder:text-faint focus:border-line-accent" /></label>
        <div className="mt-3 grid grid-cols-4 gap-1 rounded-lg border border-line bg-sunken p-1 text-xs font-medium" role="group" aria-label="Filter by difficulty">
          {(["All", ...DIFFICULTIES] as const).map(level => <button key={level} onClick={() => setDifficulty(level)} aria-pressed={difficulty === level} className={`rounded-md px-2 py-1.5 transition ${difficulty === level ? "bg-tint-strong text-ink" : "text-subtle hover:text-ink"}`}>{level}</button>)}
        </div>
        <ul className="mt-3 max-h-[45vh] sm:max-h-[360px] space-y-0.5 overflow-y-auto border-t border-line pt-3 xl:max-h-[820px]">
          {filtered.map(challenge => {
            const active = challenge.id === selected.id;
            return <li key={challenge.id}><button onClick={() => select(challenge.id)} aria-current={active ? "true" : undefined} className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition ${active ? "bg-tint-strong" : "hover:bg-raised"}`}>
              {solved[challenge.id] ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-label="Solved" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-faint" aria-label="Not solved" />}
              <span className="min-w-0 flex-1">
                <span className={`block text-[13px] leading-5 ${active ? "text-ink" : "text-body"}`}>{challenge.title}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-faint"><span>{challenge.topic}</span><DifficultyBadge difficulty={challenge.difficulty} /></span>
              </span>
            </button></li>;
          })}
          {!filtered.length && <li className="px-2 py-4 text-sm text-subtle">No problems match. Try another search or difficulty.</li>}
        </ul>
      </aside>

      <section ref={problemRef} aria-label="Current SQL problem" className="min-w-0 scroll-mt-20 space-y-5 md:scroll-mt-6">
        <article className={`${panel} p-6 sm:p-7`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-tint-strong px-2.5 py-1 text-xs font-semibold text-accent-soft">{selected.topic}</span>
            <DifficultyBadge difficulty={selected.difficulty} />
            <span className="text-xs text-faint">Problem {index + 1} of {SQL_CHALLENGES.length}</span>
            {progress && <span className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent"><Trophy className="h-3.5 w-3.5" />Solved{progress.solvedAt ? ` · ${new Date(progress.solvedAt).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}` : ""}</span>}
          </div>
          <h3 className="mt-4 text-2xl font-semibold tracking-[-0.035em] text-ink sm:text-[28px]">{selected.title}</h3>
          <div className="mt-5 rounded-xl border border-line-strong bg-tint p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.11em] text-accent-soft"><Lightbulb className="h-3.5 w-3.5" />Concept</p>
            <p className="mt-2 text-sm leading-7 text-body"><Rich text={selected.concept} /></p>
          </div>
          <div className="mt-5">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.11em] text-subtle"><Target className="h-3.5 w-3.5" />Your task</p>
            <p className="mt-2 max-w-4xl text-sm leading-7 text-body"><Rich text={selected.prompt} /></p>
          </div>
          {selected.kind === "index" && <div className="mt-4">
            <p className="text-xs font-bold uppercase tracking-[0.11em] text-subtle">Query to speed up</p>
            <pre className="mt-2 overflow-x-auto rounded-lg border border-line bg-panel p-4 font-mono text-[13px] leading-5 text-body">{selected.query}</pre>
          </div>}
          {selected.hint && <>
            <button onClick={() => setHintOpen(open => !open)} aria-expanded={hintOpen} className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-accent-soft hover:text-ink"><Lightbulb className="h-3.5 w-3.5" />{hintOpen ? "Hide hint" : "Show hint"}<ChevronDown className={`h-3.5 w-3.5 transition ${hintOpen ? "rotate-180" : ""}`} /></button>
            {hintOpen && <p className="mt-2 rounded-lg border border-line-strong bg-tint p-3 text-sm leading-6 text-body"><Rich text={selected.hint} /></p>}
          </>}
        </article>

        <SqlSchemaView key={`schema-${selected.id}`} challenge={selected} />

        {loaded
          ? <PythonChallenge
              key={`sql-${selected.id}`}
              lessonId={selected.id}
              challenge={selected}
              passedCode={progress?.userCode}
              passedAt={progress?.solvedAt}
              onPassed={code => markSolved(selected.id, code)}
              language="sql"
              buildScript={code => buildSqlChallengeScript(code, selected)}
              draftKey={draftKey(selected.id)}
              hidePrompt
              tabularResults
              labels={selected.kind === "index" ? {
                title: "Your indexes",
                ariaLabel: "SQL indexing challenge",
                runtime: "SQLite DDL · checked in your browser",
                idle: "Run the checks to apply your CREATE INDEX statements, read the query plan and confirm the query still returns the same rows.",
                running: "Applying your indexes and reading the query plan…",
                allPassed: "All checks passed. Challenge solved.",
                loadError: "Your SQL could not run",
                noReport: "The checks finished without a report.",
              } : {
                title: "Your query",
                ariaLabel: "SQL challenge",
                runtime: "SQLite · checked in your browser",
                idle: "Run the checks to grade your query. Each check loads a fresh database and compares your rows with the reference answer.",
                running: "Running your query against each dataset…",
                allPassed: "All checks passed. Challenge solved.",
                loadError: "Your SQL could not run",
                noReport: "The checks finished without a report.",
              }}
            />
          : <div className={`${panel} p-5 text-sm text-faint`}>Loading your editor…</div>}

        <nav className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel p-4" aria-label="Problem navigation">
          <button onClick={() => select(SQL_CHALLENGES[index - 1].id)} disabled={index <= 0} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-subtle hover:bg-tint-strong disabled:opacity-35"><ArrowLeft className="h-4 w-4" />Previous</button>
          <p className="text-xs text-faint">Solves are saved with your workspace progress.</p>
          <button onClick={() => select(SQL_CHALLENGES[index + 1].id)} disabled={index >= SQL_CHALLENGES.length - 1} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-body hover:bg-tint-strong disabled:opacity-35">Next<ArrowRight className="h-4 w-4" /></button>
        </nav>
      </section>
    </div>
  </div>;
}
