"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, EyeOff, Flag, History, Timer, XCircle } from "lucide-react";
import { CodeEditor } from "@/components/CodeEditor";
import { ResizableSplitPane } from "@/components/ResizableSplitPane";
import type { DSAProblem, DSAProblemSummary } from "@/data/dsa/types";
import { problemProgress } from "@/data/dsa-curriculum";
import { PATTERN_PLAYBOOK_MAP } from "@/data/dsa-patterns";
import type { MockSession, ProblemProgress } from "@/lib/storage";
import { ProblemPanel } from "./ProblemPanel";
import { apiFetch } from "@/lib/local-api";

const SESSION_KEY = "interviewos:dsa:mock-session:v2";
export const MOCK_DRAFT_PREFIX = "interviewos:dsa:mock-draft:";
const LIMIT_SECONDS = 35 * 60;
const DIFFICULTIES = ["Mixed (Med/Hard)", "Easy", "Medium", "Hard"] as const;
type DifficultyChoice = (typeof DIFFICULTIES)[number];
type PoolChoice = "core-4yoe" | "all";

const SELF_RATINGS: ReadonlyArray<readonly [number, string, string]> = [
  [0, "Blank", "Couldn’t find an approach"],
  [1, "Stuck", "Wrong approach"],
  [2, "Close", "Right idea, buggy code"],
  [3, "Struggled", "Solved with hesitation"],
  [4, "Solid", "Solved and explained it"],
  [5, "Ready", "Clean, quick, well explained"],
];

const field =
  "w-full rounded-xl border border-line bg-sunken px-3 py-2.5 text-sm text-ink outline-none focus:border-line-accent";
const card = "rounded-2xl border border-line bg-panel";

type Base = {
  problemId: string;
  difficulty: DifficultyChoice;
  startedAt: string;
  passed: boolean;
  statedTime: string;
  statedSpace: string;
};
type Session = (Base & { phase: "active" }) | (Base & { phase: "finished"; durationSeconds: number });

function filterPool(summaries: DSAProblemSummary[], difficulty: DifficultyChoice, poolChoice: PoolChoice) {
  return summaries.filter((p) => {
    const matchesDiff =
      difficulty === "Mixed (Med/Hard)" ? p.difficulty === "Medium" || p.difficulty === "Hard" : p.difficulty === difficulty;
    if (!matchesDiff) return false;
    if (poolChoice === "core-4yoe") {
      const pb = PATTERN_PLAYBOOK_MAP[p.category];
      return pb ? pb.seniorPriority !== "stretch" : true;
    }
    return true;
  });
}

function pickProblem(
  summaries: DSAProblemSummary[],
  difficulty: DifficultyChoice,
  poolChoice: PoolChoice,
  progress: Record<string, ProblemProgress>,
): DSAProblemSummary {
  const pool = filterPool(summaries, difficulty, poolChoice);
  const unsolved = pool.filter((problem) => !problemProgress(problem, progress)?.solved);
  const choices = unsolved.length ? unsolved : pool.length ? pool : summaries;
  return choices[Math.floor(Math.random() * choices.length)];
}

function clock(totalSeconds: number) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function restore(summaries: DSAProblemSummary[]): Session | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (!parsed || (parsed.phase !== "active" && parsed.phase !== "finished")) return null;
    if (!summaries.some((problem) => problem.id === parsed.problemId) || Number.isNaN(Date.parse(parsed.startedAt))) return null;
    return parsed as Session;
  } catch {
    return null;
  }
}

interface MockInterviewProps {
  summaries: DSAProblemSummary[];
  loadProblem: (id: string) => Promise<DSAProblem | undefined>;
  progress: Record<string, ProblemProgress>;
  sessions: MockSession[];
  onProgress: (problemId: string, entry: ProblemProgress) => void;
  onSessionsSaved: (sessions: MockSession[]) => void;
  onOpenProblem: (problemId: string) => void;
}

export function MockInterview({
  summaries,
  loadProblem,
  progress,
  sessions,
  onProgress,
  onSessionsSaved,
  onOpenProblem,
}: MockInterviewProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [problem, setProblem] = useState<DSAProblem | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [restored, setRestored] = useState(false);
  const [difficulty, setDifficulty] = useState<DifficultyChoice>("Mixed (Med/Hard)");
  const [poolChoice, setPoolChoice] = useState<PoolChoice>("core-4yoe");
  const [rating, setRating] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [now, setNow] = useState(0);

  useEffect(() => {
    setSession(restore(summaries));
    setRestored(true);
  }, [summaries]);

  useEffect(() => {
    if (!restored) return;
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch { /* ignore */ }
  }, [session, restored]);

  useEffect(() => {
    if (!session?.problemId) {
      setProblem(null);
      setLoadFailed(false);
      return;
    }
    let live = true;
    setLoadFailed(false);
    void loadProblem(session.problemId)
      .then((loaded) => {
        if (!live) return;
        if (loaded) setProblem(loaded);
        else setLoadFailed(true);
      })
      .catch(() => {
        if (live) setLoadFailed(true);
      });
    return () => {
      live = false;
    };
  }, [session?.problemId, loadProblem]);

  const active = session?.phase === "active";
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [active]);

  function start() {
    const picked = pickProblem(summaries, difficulty, poolChoice, progress);
    try {
      localStorage.removeItem(`${MOCK_DRAFT_PREFIX}${picked.id}`);
    } catch { /* ignore */ }
    setRating(null);
    setSaveState("idle");
    setConfirmAbandon(false);
    setConfirmDiscard(false);
    setSession({
      phase: "active",
      problemId: picked.id,
      difficulty,
      startedAt: new Date().toISOString(),
      passed: false,
      statedTime: "",
      statedSpace: "",
    });
  }

  function update(changes: Partial<Base>) {
    setSession((current) => (current ? ({ ...current, ...changes } as Session) : current));
  }

  function finish() {
    if (session?.phase !== "active") return;
    setSession({
      ...session,
      phase: "finished",
      durationSeconds: Math.round((Date.now() - Date.parse(session.startedAt)) / 1000),
    });
  }

  async function save() {
    if (session?.phase !== "finished" || rating === null) return;
    setSaveState("saving");
    try {
      const response = await apiFetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mockSession: {
            problemId: session.problemId,
            startedAt: session.startedAt,
            durationSeconds: session.durationSeconds,
            passed: session.passed,
            statedTime: session.statedTime,
            statedSpace: session.statedSpace,
            selfRating: rating,
          },
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save");
      onSessionsSaved(data.state?.mockSessions ?? []);
      if (session.passed) {
        const review = await apiFetch("/api/dsa/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ problemId: session.problemId, quality: rating }),
        });
        const reviewed = await review.json();
        if (review.ok && reviewed.progress) onProgress(session.problemId, reviewed.progress);
      }
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  if (!restored) return <div className={`${card} p-6 text-sm text-faint`}>Loading…</div>;
  if (session && loadFailed) {
    return (
      <div className={`${card} flex flex-wrap items-center justify-between gap-3 p-6 text-sm text-subtle`}>
        <span>Could not load the mock problem.</span>
        <button onClick={start} className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover">
          Pick another problem
        </button>
      </div>
    );
  }
  if (session && !problem) return <div className={`${card} p-6 text-sm text-faint`}>Loading mock problem…</div>;

  if (session?.phase === "active" && problem) {
    const elapsed = now ? (now - Date.parse(session.startedAt)) / 1000 : 0;
    const remaining = LIMIT_SECONDS - elapsed;
    const ready = session.statedTime.trim() && session.statedSpace.trim();
    return (
      <section className="space-y-5" aria-label="Mock interview in progress">
        <div className={`${card} flex flex-wrap items-center justify-between gap-3 px-5 py-4`}>
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-accent-soft">
              <EyeOff className="h-3.5 w-3.5 text-accent" /> Mock interview · {session.difficulty}
            </p>
            <p className="mt-1 text-sm text-body">
              Category &amp; hints are hidden. Clarify edge cases, state your invariant, then enter complexity before finishing.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span
              role="timer"
              aria-label="Time remaining"
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 font-mono text-lg font-semibold ${
                remaining <= 0
                  ? "border-danger-line bg-danger-bg text-danger"
                  : remaining < 300
                    ? "border-warn-line bg-warn-bg text-warn"
                    : "border-line-strong bg-sunken text-ink"
              }`}
            >
              <Timer className="h-4 w-4" />
              {remaining <= 0 ? `+${clock(-remaining)}` : clock(remaining)}
            </span>
            {confirmAbandon ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setSession(null);
                    setConfirmAbandon(false);
                  }}
                  className="rounded-lg bg-danger-solid px-3 py-2 text-xs font-semibold text-white hover:bg-danger-solid"
                >
                  Confirm abandon
                </button>
                <button
                  onClick={() => setConfirmAbandon(false)}
                  className="rounded-lg border border-line-strong px-2.5 py-2 text-xs text-subtle hover:text-ink"
                >
                  Keep going
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmAbandon(true)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-subtle hover:bg-raised hover:text-ink"
              >
                Abandon
              </button>
            )}
          </div>
        </div>

        {remaining <= 0 && (
          <p role="alert" className="rounded-xl border border-danger-line bg-danger-bg px-4 py-3 text-sm text-danger">
            Time’s up. In a real interview you’d wrap up now: state your time/space complexity and finish.
          </p>
        )}

        <ResizableSplitPane
          storageKey="interviewos:ui:mock-split"
          defaultRatio={44}
          desktopHeightClass="lg:h-[calc(100vh-11rem)] lg:min-h-[580px]"
          left={
            <ProblemPanel
              fill
              key={problem.id}
              problem={problem}
              solved={false}
              hideCategory
              lockedTabs={["intuition", "solution"]}
              lockedReason="Available after the interview"
            />
          }
          right={
            <CodeEditor
              fill
              sessionKey={`mock:${problem.id}:${session.startedAt}`}
              initialCode={problem.starterCode}
              draftKey={`${MOCK_DRAFT_PREFIX}${problem.id}`}
              runWrapper={problem.runWrapper}
              problemId={problem.id}
              askRating={false}
              onSuccess={(entry) => onProgress(problem.id, entry)}
              onResult={(passed) => {
                if (passed) update({ passed: true });
              }}
            />
          }
        />

        <div className={`${card} p-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">Before you finish</h3>
              <p className="mt-0.5 text-xs text-faint">
                State the time &amp; space complexity of your solution, as you would to an interviewer.
              </p>
            </div>
            <span className={`flex items-center gap-1.5 text-xs font-medium ${session.passed ? "text-accent" : "text-faint"}`}>
              {session.passed ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> All tests passed
                </>
              ) : (
                "Tests not passing yet"
              )}
            </span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <label className="text-xs text-subtle">
              Time complexity
              <input
                value={session.statedTime}
                onChange={(event) => update({ statedTime: event.target.value })}
                maxLength={200}
                placeholder="e.g. O(n log n)"
                className={`${field} mt-1`}
              />
            </label>
            <label className="text-xs text-subtle">
              Space complexity
              <input
                value={session.statedSpace}
                onChange={(event) => update({ statedSpace: event.target.value })}
                maxLength={200}
                placeholder="e.g. O(n)"
                className={`${field} mt-1`}
              />
            </label>
            <button
              onClick={finish}
              disabled={!ready}
              className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-ink shadow-sm shadow-accent/15 transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Flag className="h-4 w-4" /> Finish interview
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (session?.phase === "finished" && problem) {
    return (
      <section className="space-y-5" aria-label="Mock interview results">
        <div className={`${card} p-5 sm:p-6`}>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-subtle">Mock interview · debrief</p>
          <h2 className="mt-2 text-xl font-semibold text-ink">{problem.title}</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-sunken p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-faint">TESTS</p>
              <p className={`mt-1 flex items-center gap-1.5 text-sm font-semibold ${session.passed ? "text-accent" : "text-danger"}`}>
                {session.passed ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" /> All passed
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4" /> Not passing
                  </>
                )}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-sunken p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-faint">TIME USED</p>
              <p className={`mt-1 text-sm font-semibold ${session.durationSeconds > LIMIT_SECONDS ? "text-warn" : "text-ink"}`}>
                {clock(session.durationSeconds)} <span className="font-normal text-faint">of {clock(LIMIT_SECONDS)}</span>
              </p>
            </div>
            <div className="rounded-xl border border-line bg-sunken p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-faint">PATTERN REVEALED</p>
              <p className="mt-1 text-sm font-semibold text-accent-soft">
                {problem.category} · {problem.difficulty}
              </p>
            </div>
          </div>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="text-xs text-faint">
                  <th className="pb-2 font-medium">Complexity</th>
                  <th className="pb-2 font-medium">You said</th>
                  <th className="pb-2 font-medium">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr>
                  <td className="py-2.5 text-subtle">Time</td>
                  <td className="py-2.5 font-mono text-xs text-ink">{session.statedTime}</td>
                  <td className="py-2.5 font-mono text-xs text-accent">{problem.timeComplexity}</td>
                </tr>
                <tr>
                  <td className="py-2.5 text-subtle">Space</td>
                  <td className="py-2.5 font-mono text-xs text-ink">{session.statedSpace}</td>
                  <td className="py-2.5 font-mono text-xs text-body">{problem.spaceComplexity}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-ink">How did it go?</h3>
            <p className="mt-1 text-xs text-faint">
              Be honest; {session.passed ? "this also schedules your next from-scratch review." : "unsolved problems stay in the practice pool."}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {SELF_RATINGS.map(([value, label, hint]) => (
                <button
                  key={value}
                  onClick={() => setRating(value)}
                  aria-pressed={rating === value}
                  disabled={saveState === "saving" || saveState === "saved"}
                  className={`rounded-xl border px-3 py-2 text-left transition disabled:opacity-60 ${
                    rating === value
                      ? "border-accent bg-tint-strong"
                      : "border-line bg-sunken hover:border-line-strong"
                  }`}
                >
                  <span className="block text-xs font-semibold text-ink">
                    {value} · {label}
                  </span>
                  <span className="block text-xs leading-4 text-faint">{hint}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {saveState === "saved" ? (
                <>
                  <span className="flex items-center gap-1.5 text-sm text-accent">
                    <CheckCircle2 className="h-4 w-4" /> Saved
                  </span>
                  <button
                    onClick={() => setSession(null)}
                    className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
                  >
                    Start another
                  </button>
                  <button
                    onClick={() => {
                      setSession(null);
                      onOpenProblem(problem.id);
                    }}
                    className="rounded-xl border border-line-strong px-4 py-2 text-sm text-body hover:border-line-accent"
                  >
                    See the solution
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={save}
                    disabled={rating === null || saveState === "saving"}
                    className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {saveState === "saving" ? "Saving…" : "Save session"}
                  </button>
                  {confirmDiscard ? (
                    <span className="flex items-center gap-2">
                      <button
                        onClick={() => setSession(null)}
                        className="rounded-lg bg-danger-solid px-3 py-1.5 text-xs font-semibold text-white hover:bg-danger-solid"
                      >
                        Yes, discard
                      </button>
                      <button
                        onClick={() => setConfirmDiscard(false)}
                        className="text-xs text-subtle hover:text-ink"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      onClick={() => setConfirmDiscard(true)}
                      className="rounded-lg px-3 py-2 text-xs text-faint hover:text-ink"
                    >
                      Discard
                    </button>
                  )}
                </>
              )}
              {saveState === "error" && (
                <span role="alert" className="text-xs text-warn">
                  Couldn’t save the session. Try again.
                </span>
              )}
            </div>
          </div>
        </div>
        <MockHistory sessions={sessions} summaries={summaries} />
      </section>
    );
  }

  const pool = filterPool(summaries, difficulty, poolChoice);
  const unsolvedLeft = pool.filter((item) => !problemProgress(item, progress)?.solved).length;
  return (
    <section className="space-y-5" aria-label="Mock interview">
      <div className={`${card} p-5 sm:p-6`}>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-tint-strong p-2.5 text-accent">
            <Timer className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-ink">Mock interview (35 min)</h2>
            <p className="mt-1 max-w-2xl text-sm text-subtle">
              Category badges, lesson links, hints, and solutions stay hidden until you finish, like a real coding screen.
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <label className="text-xs text-subtle">
            Problem pool
            <select
              value={poolChoice}
              onChange={(event) => setPoolChoice(event.target.value as PoolChoice)}
              className={`${field} mt-1 w-48`}
            >
              <option value="core-4yoe">Core patterns</option>
              <option value="all">Full Bank ({summaries.length})</option>
            </select>
          </label>
          <label className="text-xs text-subtle">
            Difficulty
            <select
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value as DifficultyChoice)}
              className={`${field} mt-1 w-44`}
            >
              {DIFFICULTIES.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <button
            onClick={start}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
          >
            <Timer className="h-4 w-4" /> Start the clock
          </button>
          <span className="pb-2.5 text-xs text-faint">
            {unsolvedLeft
              ? `${unsolvedLeft} unsolved in this pool`
              : `All ${pool.length} solved — you’ll get a fresh repeat`}
          </span>
        </div>
      </div>
      <MockHistory sessions={sessions} summaries={summaries} />
    </section>
  );
}

function MockHistory({ sessions, summaries }: { sessions: MockSession[]; summaries: DSAProblemSummary[] }) {
  const recent = [...sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 10);
  return (
    <div className={`${card} p-5`}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <History className="h-4 w-4 text-faint" /> Recent mock interviews
      </h3>
      {recent.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="text-xs text-faint">
                <th className="pb-2 font-medium">Problem</th>
                <th className="pb-2 font-medium">Date</th>
                <th className="pb-2 font-medium">Time</th>
                <th className="pb-2 font-medium">Tests</th>
                <th className="pb-2 font-medium">Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {recent.map((item) => {
                const problem = summaries.find((entry) => entry.id === item.problemId);
                return (
                  <tr key={item.id}>
                    <td className="py-2.5 text-ink">{problem?.title ?? item.problemId}</td>
                    <td className="py-2.5 text-xs text-faint">
                      {new Date(item.startedAt).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}
                    </td>
                    <td
                      className={`py-2.5 font-mono text-xs ${
                        item.durationSeconds > LIMIT_SECONDS ? "text-warn" : "text-body"
                      }`}
                    >
                      {clock(item.durationSeconds)}
                    </td>
                    <td className="py-2.5">
                      {item.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-accent" aria-label="Passed" />
                      ) : (
                        <XCircle className="h-4 w-4 text-danger" aria-label="Not passed" />
                      )}
                    </td>
                    <td className="py-2.5 text-xs text-body">{item.selfRating ?? "—"}/5</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 text-sm text-faint">No mock interviews yet. Your results will appear here.</p>
      )}
    </div>
  );
}
