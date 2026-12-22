"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  Code2,
  Compass,
  Filter,
  Flame,
  Gauge,
  GitCompare,
  Lightbulb,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { rich } from "@/components/RichText";
import { CodeView } from "@/components/CodeView";
import type { DSACategory, DSAProblem, DSAProblemSummary } from "@/data/dsa/types";
import { problemProgress } from "@/data/dsa-curriculum";
import {
  CONFUSED_PAIRS,
  CONSTRAINT_RULES,
  PATTERN_PLAYBOOK_MAP,
  PATTERN_PLAYBOOKS,
  type PatternShape,
  type SeniorPriority,
} from "@/data/dsa-patterns";
import type { ProblemProgress } from "@/lib/storage";

type SubTab = "guide" | "drill" | "traps" | "readiness";

const SHAPES: Array<PatternShape | "All"> = [
  "All",
  "Array & String",
  "Tree & Graph",
  "Intervals & Ordering",
  "Optimization & DP",
  "Data Structure Design",
  "Math & Bits",
];

const PRIORITY_META: Record<SeniorPriority, { label: string; cls: string }> = {
  "must-know": { label: "Must-know", cls: "border-line-accent bg-tint-strong text-accent" },
  "high-yield": { label: "High-yield", cls: "border-line-strong bg-tint text-body" },
  stretch: { label: "Stretch / Staff", cls: "border-warn-line bg-warn-bg text-warn" },
};

const DRILL_STATS_KEY = "interviewos:pattern-drill:v1";

interface DrillStats {
  attempted: number;
  correct: number;
  streak: number;
  bestStreak: number;
  byCategory: Record<string, { attempts: number; hits: number }>;
}

const EMPTY_STATS: DrillStats = { attempted: 0, correct: 0, streak: 0, bestStreak: 0, byCategory: {} };

function readDrillStats(): DrillStats {
  try {
    const raw = JSON.parse(localStorage.getItem(DRILL_STATS_KEY) || "null");
    if (raw && typeof raw === "object" && typeof raw.attempted === "number") {
      return { ...EMPTY_STATS, ...raw, byCategory: raw.byCategory && typeof raw.byCategory === "object" ? raw.byCategory : {} };
    }
  } catch { /* ignore */ }
  return EMPTY_STATS;
}

function saveDrillStats(stats: DrillStats) {
  try {
    localStorage.setItem(DRILL_STATS_KEY, JSON.stringify(stats));
  } catch { /* ignore */ }
}

const COMPLEXITY_CHOICES = [
  "O(1) / O(log n)",
  "O(n)",
  "O(n log n)",
  "O(n²) / O(m·n)",
  "O(V + E) / O((V+E) log V)",
  "Exponential (O(2ⁿ) / O(n!))",
] as const;

function inferExpectedComplexityBucket(timeComplexity: string): string {
  const s = timeComplexity.toLowerCase();
  if (/2\^|n!|exponential|2ⁿ|n\*/.test(s) && /2\^|n!|exponential|2ⁿ/.test(s)) return "Exponential (O(2ⁿ) / O(n!))";
  if (/v\s*\+\s*e|n\s*\+\s*e|e\s*log|rows\s*[×x*]\s*col/.test(s)) return "O(V + E) / O((V+E) log V)";
  if (/n\^2|n²|m\s*[×x*]\s*n|n\s*[×x*]\s*sum|n\s*[×x*]\s*e|n\^3|n³/.test(s)) return "O(n²) / O(m·n)";
  if (/log\s*n|log\s*k|log\s*m/.test(s)) {
    if (/\bn\s*log|\be\s*log|n\s*\*\s*log|n\s*×\s*log/.test(s)) return "O(n log n)";
    return "O(1) / O(log n)";
  }
  if (/o\(1\)/.test(s)) return "O(1) / O(log n)";
  return "O(n)";
}

function buildDrillOptions(correct: DSACategory): DSACategory[] {
  const playbook = PATTERN_PLAYBOOK_MAP[correct];
  const pool: DSACategory[] = [];
  if (playbook) {
    for (const c of playbook.closeConfusions) {
      if (c !== correct && !pool.includes(c)) pool.push(c);
    }
    // Fill up to 3 distractors with same-shape patterns first, then must-know patterns
    for (const p of PATTERN_PLAYBOOKS) {
      if (pool.length >= 3) break;
      if (p.category !== correct && p.shape === playbook.shape && !pool.includes(p.category)) pool.push(p.category);
    }
  }
  for (const p of PATTERN_PLAYBOOKS) {
    if (pool.length >= 3) break;
    if (p.category !== correct && !pool.includes(p.category)) pool.push(p.category);
  }
  const options = [correct, ...pool.slice(0, 3)];
  // Deterministic-feeling shuffle
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

interface PatternLabProps {
  summaries: DSAProblemSummary[];
  progress: Record<string, ProblemProgress>;
  loadProblem: (id: string) => Promise<DSAProblem | undefined>;
  onOpenTopic: (topic: DSACategory) => void;
  onOpenProblem: (id: string) => void;
}

const card = "rounded-2xl border border-line bg-panel";

export function PatternLab({ summaries, progress, loadProblem, onOpenTopic, onOpenProblem }: PatternLabProps) {
  const [subTab, setSubTab] = useState<SubTab>("guide");
  const [shape, setShape] = useState<PatternShape | "All">("All");
  const [priority, setPriority] = useState<SeniorPriority | "all">("all");
  const [activeConstraint, setActiveConstraint] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [expandedCat, setExpandedCat] = useState<DSACategory | null>("Sliding Window");

  // Drill state
  const [drillScope, setDrillScope] = useState<"core" | "all">("core");
  const [drillStats, setDrillStats] = useState<DrillStats>(EMPTY_STATS);
  const [drillProblem, setDrillProblem] = useState<DSAProblem | null>(null);
  const [drillOptions, setDrillOptions] = useState<DSACategory[]>([]);
  const [drillLoading, setDrillLoading] = useState(false);
  const [drillError, setDrillError] = useState(false);
  const [chosenCategory, setChosenCategory] = useState<DSACategory | null>(null);
  const [chosenComplexity, setChosenComplexity] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);

  useEffect(() => {
    setDrillStats(readDrillStats());
  }, []);

  const countsByCategory = useMemo(() => {
    const map: Record<string, { total: number; solved: number; ratings: number[] }> = {};
    for (const p of summaries) {
      const bucket = (map[p.category] ??= { total: 0, solved: 0, ratings: [] });
      bucket.total += 1;
      const entry = problemProgress(p, progress);
      if (entry?.solved) bucket.solved += 1;
      if (entry?.review?.history?.length) {
        bucket.ratings.push(entry.review.history[entry.review.history.length - 1]);
      }
    }
    return map;
  }, [summaries, progress]);

  const constraintRule = activeConstraint ? CONSTRAINT_RULES.find((r) => r.id === activeConstraint) : null;

  const filteredPlaybooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PATTERN_PLAYBOOKS.filter((pb) => {
      if (shape !== "All" && pb.shape !== shape) return false;
      if (priority !== "all" && pb.seniorPriority !== priority) return false;
      if (constraintRule && !constraintRule.typicalPatterns.includes(pb.category)) return false;
      if (q) {
        const hay = `${pb.category} ${pb.headline} ${pb.signals.join(" ")} ${pb.notThisWhen} ${pb.pythonTools}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [shape, priority, constraintRule, search]);

  const nextDrillQuestion = useCallback(
    async (scopeOverride?: "core" | "all") => {
      const scope = scopeOverride ?? drillScope;
      const pool = summaries.filter((p) => {
        if (scope === "core") {
          const pb = PATTERN_PLAYBOOK_MAP[p.category];
          return pb && pb.seniorPriority !== "stretch";
        }
        return true;
      });
      const fresh = pool.filter((p) => !seenIds.includes(p.id));
      const candidates = fresh.length ? fresh : pool;
      if (!candidates.length) return;
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      setDrillLoading(true);
      setDrillError(false);
      setChosenCategory(null);
      setChosenComplexity(null);
      setSubmitted(false);
      try {
        const full = await loadProblem(picked.id);
        if (full) {
          setDrillProblem(full);
          setDrillOptions(buildDrillOptions(full.category));
          setSeenIds((prev) => [...prev.slice(-25), full.id]);
        } else {
          setDrillError(true);
        }
      } catch {
        setDrillError(true);
      } finally {
        setDrillLoading(false);
      }
    },
    [drillScope, loadProblem, seenIds, summaries],
  );

  useEffect(() => {
    if (subTab === "drill" && !drillProblem && !drillLoading && !drillError) {
      void nextDrillQuestion();
    }
  }, [subTab, drillProblem, drillLoading, drillError, nextDrillQuestion]);

  function submitDrill() {
    if (!drillProblem || !chosenCategory || submitted) return;
    const hit = chosenCategory === drillProblem.category;
    const prevCat = drillStats.byCategory[drillProblem.category] ?? { attempts: 0, hits: 0 };
    const nextStreak = hit ? drillStats.streak + 1 : 0;
    const next: DrillStats = {
      attempted: drillStats.attempted + 1,
      correct: drillStats.correct + (hit ? 1 : 0),
      streak: nextStreak,
      bestStreak: Math.max(drillStats.bestStreak, nextStreak),
      byCategory: {
        ...drillStats.byCategory,
        [drillProblem.category]: { attempts: prevCat.attempts + 1, hits: prevCat.hits + (hit ? 1 : 0) },
      },
    };
    setDrillStats(next);
    saveDrillStats(next);
    setSubmitted(true);
  }

  // Readiness ranking: surface weakest must-know / high-yield patterns first
  const readinessRows = useMemo(() => {
    return PATTERN_PLAYBOOKS.map((pb) => {
      const counts = countsByCategory[pb.category] ?? { total: 0, solved: 0, ratings: [] };
      const drill = drillStats.byCategory[pb.category];
      const solveRatio = counts.total ? counts.solved / counts.total : 0;
      const avgRating = counts.ratings.length ? counts.ratings.reduce((a, b) => a + b, 0) / counts.ratings.length : null;
      const drillAcc = drill && drill.attempts > 0 ? drill.hits / drill.attempts : null;
      // Composite readiness score 0..100
      const score = Math.round(
        solveRatio * 65 +
          (avgRating !== null ? (avgRating / 5) * 20 : solveRatio * 20) +
          (drillAcc !== null ? drillAcc * 15 : solveRatio * 15),
      );
      return { pb, counts, drill, solveRatio, avgRating, drillAcc, score };
    });
  }, [countsByCategory, drillStats.byCategory]);

  const weakestMustKnow = useMemo(
    () =>
      readinessRows
        .filter((r) => r.pb.seniorPriority === "must-know")
        .sort((a, b) => a.score - b.score)
        .slice(0, 4),
    [readinessRows],
  );

  const expectedComplexity = drillProblem ? inferExpectedComplexityBucket(drillProblem.timeComplexity) : "";
  const accuracy = drillStats.attempted ? Math.round((drillStats.correct / drillStats.attempted) * 100) : 0;

  return (
    <section className="space-y-6" aria-label="Pattern recognition lab">
      {/* Top Hero Strip */}
      <div className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-accent-soft">
              <Brain className="h-4 w-4 text-accent" /> Pattern recognition
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              Recognize the right pattern in the first 60 seconds<span className="text-accent">.</span>
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-subtle">
              Senior coding rounds rarely fail on syntax — they fail on choosing the wrong pattern early. Read constraints first, eliminate look-alike traps, and train blind recognition without category spoilers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["guide", "Decision guide", Compass],
                ["drill", "Blind recognition drill", Target],
                ["traps", "Don't confuse these", GitCompare],
                ["readiness", "Readiness radar", Gauge],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setSubTab(id)}
                aria-pressed={subTab === id}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                  subTab === id
                    ? "border-line-accent bg-tint-strong text-accent-soft"
                    : "border-line bg-sunken text-subtle hover:border-line-strong hover:text-ink"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SUBTAB 1: DECISION GUIDE */}
      {subTab === "guide" && (
        <div className="space-y-5">
          {/* Interactive Constraint -> Complexity Bar */}
          <div className={`${card} p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Sparkles className="h-4 w-4 text-accent" /> Step 1: Read the constraints first (click a size to filter patterns)
                </h3>
                <p className="mt-0.5 text-xs text-faint">
                  Input bounds immediately tell you the target Big-O and rule out brute-force or exponential approaches.
                </p>
              </div>
              {activeConstraint && (
                <button
                  onClick={() => setActiveConstraint(null)}
                  className="rounded-lg border border-line-strong px-2.5 py-1 text-xs text-accent-soft hover:bg-tint"
                >
                  Clear constraint filter
                </button>
              )}
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              {CONSTRAINT_RULES.map((rule) => {
                const active = activeConstraint === rule.id;
                return (
                  <button
                    key={rule.id}
                    onClick={() => setActiveConstraint(active ? null : rule.id)}
                    aria-pressed={active}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-accent bg-tint-strong"
                        : "border-line bg-sunken hover:border-line-strong"
                    }`}
                  >
                    <p className="font-mono text-xs font-bold text-accent">{rule.range}</p>
                    <p className="mt-1 text-xs font-semibold text-ink">{rule.targetComplexity}</p>
                    <p className="mt-1 line-clamp-2 text-xs leading-4 text-faint">{rule.note}</p>
                  </button>
                );
              })}
            </div>
            {constraintRule && (
              <p className="mt-3 rounded-lg border border-line-strong bg-tint px-3.5 py-2.5 text-xs text-body">
                <strong className="text-accent">{constraintRule.range} → {constraintRule.targetComplexity}:</strong> {constraintRule.note}
              </p>
            )}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-[220px] flex-1">
              <span className="sr-only">Search patterns or signals</span>
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-faint" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search signals (e.g. 'negative', 'kth', 'shortest', 'minimize max', 'subarray')..."
                className="w-full rounded-xl border border-line bg-sunken py-2 pl-9 pr-3 text-sm text-ink outline-none placeholder:text-faint focus:border-line-accent"
              />
            </label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by input shape">
              {SHAPES.map((s) => (
                <button
                  key={s}
                  onClick={() => setShape(s)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    shape === s
                      ? "bg-accent font-semibold text-accent-ink"
                      : "border border-line bg-sunken text-subtle hover:border-line-strong hover:text-ink"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-xs text-faint">
              <Filter className="h-3.5 w-3.5" />
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as SeniorPriority | "all")}
                className="rounded-lg border border-line bg-sunken px-2.5 py-1.5 text-xs text-ink outline-none focus:border-line-accent"
              >
                <option value="all">All priorities ({PATTERN_PLAYBOOKS.length})</option>
                <option value="must-know">Must-know</option>
                <option value="high-yield">High-yield</option>
                <option value="stretch">Stretch / Staff</option>
              </select>
            </label>
          </div>

          {/* Playbook Grid */}
          <div className="grid gap-4 lg:grid-cols-2">
            {filteredPlaybooks.map((pb) => {
              const isOpen = expandedCat === pb.category;
              const stats = countsByCategory[pb.category] ?? { total: 0, solved: 0 };
              const meta = PRIORITY_META[pb.seniorPriority];
              return (
                <article
                  key={pb.category}
                  className={`overflow-hidden rounded-2xl border transition ${
                    isOpen ? "border-line-accent bg-panel" : "border-line bg-panel hover:border-line-strong"
                  }`}
                >
                  <div className="p-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`rounded-md border px-2 py-0.5 font-semibold ${meta.cls}`}>{meta.label}</span>
                      <span className="rounded-md bg-raised px-2 py-0.5 text-subtle">{pb.shape}</span>
                      <span className="ml-auto font-mono text-xs text-faint">
                        {stats.solved}/{stats.total} solved
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-ink">{pb.category}</h3>
                    <p className="mt-1 text-sm leading-6 text-body">{pb.headline}</p>

                    <div className="mt-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-subtle">Recognition signals</p>
                      <ul className="mt-2 space-y-1.5">
                        {pb.signals.map((sig, i) => (
                          <li key={i} className="flex gap-2 text-xs leading-5 text-body">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                            <span>{rich(sig)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-3.5 rounded-xl border border-warn-line bg-warn-bg p-3 text-xs leading-5 text-warn">
                      <strong className="font-semibold text-warn">Don&apos;t use when: </strong>
                      {rich(pb.notThisWhen)}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
                      <button
                        onClick={() => setExpandedCat(isOpen ? null : pb.category)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-soft hover:text-ink"
                      >
                        <ChevronDown className={`h-4 w-4 transition ${isOpen ? "rotate-180" : ""}`} />
                        {isOpen ? "Hide invariant & Python skeleton" : "Show invariant & Python skeleton"}
                      </button>
                      <button
                        onClick={() => onOpenTopic(pb.category)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-tint-strong px-3 py-1.5 text-xs font-semibold text-accent-soft transition hover:bg-tint-strong"
                      >
                        Practice {stats.total} problems <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="space-y-3 border-t border-line bg-sunken p-5">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-line bg-panel p-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-subtle">Invariant to state out loud</p>
                          <p className="mt-1.5 text-xs leading-5 text-body">{rich(pb.invariant)}</p>
                        </div>
                        <div className="rounded-xl border border-line bg-panel p-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-subtle">Complexity &amp; Python toolkit</p>
                          <p className="mt-1.5 font-mono text-xs text-accent">{pb.complexity}</p>
                          <p className="mt-1 text-xs text-subtle">{pb.pythonTools}</p>
                        </div>
                      </div>
                      <div className="overflow-hidden rounded-xl border border-line">
                        <div className="border-b border-line bg-panel px-3 py-1.5 text-xs font-semibold text-subtle">
                          Mental-model Python skeleton
                        </div>
                        <div style={{ height: Math.min(220, pb.skeleton.split("\n").length * 22 + 28) }}>
                          <CodeView code={pb.skeleton} language="python" label={`${pb.category} template`} />
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          {!filteredPlaybooks.length && (
            <div className={`${card} p-8 text-center text-sm text-faint`}>
              No patterns match those filters. Try clearing your search or constraint filter.
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: BLIND PATTERN RECOGNITION DRILL */}
      {subTab === "drill" && (
        <div className="space-y-5">
          {/* Drill Header & Stats */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className={`${card} p-4`}>
              <p className="text-xs font-semibold uppercase tracking-wider text-faint">Drill accuracy</p>
              <p className="mt-1.5 text-2xl font-bold text-ink">
                {drillStats.attempted ? `${accuracy}%` : "—"}
                <span className="ml-2 text-xs font-normal text-faint">
                  ({drillStats.correct}/{drillStats.attempted})
                </span>
              </p>
            </div>
            <div className={`${card} p-4`}>
              <p className="text-xs font-semibold uppercase tracking-wider text-faint">Current streak</p>
              <p className="mt-1.5 flex items-center gap-1.5 text-2xl font-bold text-accent">
                <Flame className="h-5 w-5" /> {drillStats.streak}
                <span className="ml-1 text-xs font-normal text-faint">best {drillStats.bestStreak}</span>
              </p>
            </div>
            <div className={`${card} flex flex-col justify-between p-4 sm:col-span-2`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-ink">Problem pool</p>
                  <p className="text-xs text-faint">Category &amp; lesson tags are hidden until you commit.</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      setDrillScope("core");
                      void nextDrillQuestion("core");
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      drillScope === "core"
                        ? "bg-accent text-accent-ink"
                        : "border border-line bg-sunken text-subtle hover:text-ink"
                    }`}
                  >
                    Core
                  </button>
                  <button
                    onClick={() => {
                      setDrillScope("all");
                      void nextDrillQuestion("all");
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      drillScope === "all"
                        ? "bg-accent text-accent-ink"
                        : "border border-line bg-sunken text-subtle hover:text-ink"
                    }`}
                  >
                    All {summaries.length}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Active Prompt */}
          {drillError ? (
            <div className={`${card} flex flex-col items-center justify-center gap-3 p-8 text-center text-sm text-subtle`}>
              <p>Could not load the problem prompt. Try another one.</p>
              <button
                onClick={() => void nextDrillQuestion()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry prompt
              </button>
            </div>
          ) : drillLoading || !drillProblem ? (
            <div className={`${card} p-8 text-center text-sm text-faint`}>Loading next blind prompt…</div>
          ) : (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
              {/* Blind Problem Statement */}
              <div className={`${card} p-6`}>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md border border-line-strong bg-tint px-2.5 py-0.5 font-semibold text-accent">
                    BLIND PROMPT · CATEGORY HIDDEN
                  </span>
                  <span
                    className={
                      drillProblem.difficulty === "Easy"
                        ? "text-success"
                        : drillProblem.difficulty === "Medium"
                          ? "text-warn"
                          : "text-danger"
                    }
                  >
                    {drillProblem.difficulty}
                  </span>
                </div>
                <h3 className="mt-3 text-xl font-bold text-ink">{drillProblem.title}</h3>
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-body">{rich(drillProblem.description)}</p>

                {drillProblem.examples.length > 0 && (
                  <div className="mt-5 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-faint">Examples</p>
                    {drillProblem.examples.slice(0, 2).map((ex, i) => (
                      <div key={i} className="rounded-xl border border-line bg-sunken p-3 font-mono text-xs leading-6">
                        <div>
                          <span className="text-faint">Input: </span>
                          <span className="break-words text-body">{ex.input}</span>
                        </div>
                        <div>
                          <span className="text-faint">Output: </span>
                          <span className="break-words text-accent">{ex.output}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-faint">Constraints (read these first!)</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-xs text-subtle">
                    {drillProblem.constraints.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Answer & Reveal Panel */}
              <div className={`${card} flex flex-col p-6`}>
                <h4 className="text-sm font-semibold text-ink">1. Which pattern unlocks the optimal solution?</h4>
                <p className="mt-1 text-xs text-faint">Options include intentionally close sibling patterns.</p>
                <div className="mt-3 grid gap-2">
                  {drillOptions.map((option) => {
                    const isPicked = chosenCategory === option;
                    const isCorrect = option === drillProblem.category;
                    let cls = "border-line bg-sunken text-body hover:border-line-strong";
                    if (submitted) {
                      if (isCorrect) cls = "border-success-line bg-success-bg text-success";
                      else if (isPicked) cls = "border-danger-line bg-danger-bg text-danger";
                      else cls = "border-line bg-sunken text-faint opacity-70";
                    } else if (isPicked) {
                      cls = "border-accent bg-tint-strong text-ink";
                    }
                    return (
                      <button
                        key={option}
                        disabled={submitted}
                        onClick={() => setChosenCategory(option)}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${cls}`}
                      >
                        <span>{option}</span>
                        {submitted && isCorrect && <CheckCircle2 className="h-4 w-4 text-success" />}
                        {submitted && isPicked && !isCorrect && <XCircle className="h-4 w-4 text-danger" />}
                      </button>
                    );
                  })}
                </div>

                <h4 className="mt-5 text-sm font-semibold text-ink">2. Target time complexity (optional self-check)</h4>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {COMPLEXITY_CHOICES.map((choice) => {
                    const active = chosenComplexity === choice;
                    const match = submitted && choice === expectedComplexity;
                    return (
                      <button
                        key={choice}
                        disabled={submitted}
                        onClick={() => setChosenComplexity(active ? null : choice)}
                        className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${
                          match
                            ? "border-success-line bg-success-bg text-success"
                            : active
                              ? "border-accent bg-tint-strong text-accent-soft"
                              : "border-line bg-sunken text-subtle hover:border-line-strong"
                        }`}
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  {!submitted ? (
                    <>
                      <button
                        onClick={submitDrill}
                        disabled={!chosenCategory}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Check recognition
                      </button>
                      <button
                        onClick={() => void nextDrillQuestion()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-xs font-medium text-subtle hover:bg-raised hover:text-ink"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Skip
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => void nextDrillQuestion()}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
                      >
                        Next blind prompt <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onOpenProblem(drillProblem.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-tint px-4 py-2.5 text-xs font-semibold text-accent-soft hover:bg-tint-strong"
                      >
                        <Code2 className="h-3.5 w-3.5" /> Code this now
                      </button>
                    </>
                  )}
                </div>

                {/* Explanation Reveal */}
                {submitted && (
                  <div className="mt-5 space-y-3 border-t border-line pt-4">
                    <div
                      className={`rounded-xl border p-3.5 text-xs leading-5 ${
                        chosenCategory === drillProblem.category
                          ? "border-success-line bg-success-bg text-success"
                          : "border-warn-line bg-warn-bg text-warn"
                      }`}
                    >
                      <p className="font-semibold">
                        {chosenCategory === drillProblem.category
                          ? `Spot on! This is ${drillProblem.category}.`
                          : `Pattern: ${drillProblem.category} (you picked ${chosenCategory}).`}
                      </p>
                      <p className="mt-1.5 text-body">{rich(drillProblem.patternIntuition.ruleOfThumb)}</p>
                    </div>
                    <div className="rounded-xl border border-line bg-sunken p-3.5 text-xs">
                      <p className="font-semibold text-accent-soft">Why this pattern fits</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-body">
                        {drillProblem.patternIntuition.recognitionTriggers.map((t, i) => (
                          <li key={i}>{rich(t)}</li>
                        ))}
                      </ul>
                      <p className="mt-2.5 font-mono text-xs text-subtle">
                        Reference complexity: <span className="text-accent">{drillProblem.timeComplexity}</span> · Space:{" "}
                        <span className="text-body">{drillProblem.spaceComplexity}</span>
                      </p>
                      {PATTERN_PLAYBOOK_MAP[drillProblem.category] && (
                        <p className="mt-2 border-t border-line pt-2 text-subtle">
                          <strong className="text-warn">Watch out: </strong>
                          {PATTERN_PLAYBOOK_MAP[drillProblem.category].notThisWhen}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: DON'T CONFUSE THESE TRAPS */}
      {subTab === "traps" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {CONFUSED_PAIRS.map((pair) => (
            <article key={pair.id} className={`${card} flex flex-col p-5 sm:p-6`}>
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-ink">{pair.title}</h3>
                <ShieldAlert className="h-4 w-4 shrink-0 text-warn" />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-panel p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-accent">{pair.left.name}</p>
                    <button
                      onClick={() => onOpenTopic(pair.left.category)}
                      className="shrink-0 whitespace-nowrap text-xs text-subtle hover:text-accent"
                    >
                      Practice →
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-body">{rich(pair.left.useWhen)}</p>
                  <p className="mt-2 font-mono text-xs text-subtle">{pair.left.complexity}</p>
                  <p className="mt-1.5 text-xs text-faint">e.g. {pair.left.example}</p>
                </div>

                <div className="rounded-xl border border-line bg-sunken p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-info">{pair.right.name}</p>
                    <button
                      onClick={() => onOpenTopic(pair.right.category)}
                      className="shrink-0 whitespace-nowrap text-xs text-info hover:text-info"
                    >
                      Practice →
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-body">{rich(pair.right.useWhen)}</p>
                  <p className="mt-2 font-mono text-xs text-subtle">{pair.right.complexity}</p>
                  <p className="mt-1.5 text-xs text-faint">e.g. {pair.right.example}</p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-line-strong bg-tint p-3 text-xs leading-5 text-body">
                <span className="flex items-center gap-1.5 font-semibold text-accent">
                  <Lightbulb className="h-3.5 w-3.5" /> Deciding question
                </span>
                <p className="mt-1">{rich(pair.decidingQuestion)}</p>
              </div>
              <div className="mt-2.5 rounded-xl border border-warn-line bg-warn-bg p-3 text-xs leading-5 text-warn">
                <span className="flex items-center gap-1.5 font-semibold text-warn">
                  <AlertTriangle className="h-3.5 w-3.5" /> Classic interview trap
                </span>
                <p className="mt-1">{rich(pair.trapExample)}</p>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* SUBTAB 4: READINESS & WEAKNESS RADAR */}
      {subTab === "readiness" && (
        <div className="space-y-5">
          <div className={`${card} p-5 sm:p-6`}>
            <h3 className="text-base font-semibold text-ink">Highest-leverage weak spots (must-know patterns)</h3>
            <p className="mt-1 text-xs text-faint">
              Ranked by solved ratio, recall, and blind recognition drill accuracy. Focus here first before grinding stretch topics.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {weakestMustKnow.map(({ pb, counts, score }) => (
                <button
                  key={pb.category}
                  onClick={() => onOpenTopic(pb.category)}
                  className="group rounded-xl border border-line-strong bg-tint p-4 text-left transition hover:border-accent"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-warn">{score}% ready</span>
                    <ArrowRight className="h-3.5 w-3.5 text-faint transition group-hover:translate-x-0.5 group-hover:text-accent" />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-ink">{pb.category}</p>
                  <p className="mt-1 text-xs text-faint">
                    {counts.solved} of {counts.total} solved
                  </p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-tint-strong">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${score}%` }} />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className={`${card} overflow-hidden`}>
            <div className="border-b border-line px-5 py-4">
              <h3 className="text-sm font-semibold text-ink">All 25 patterns — readiness breakdown</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-line text-xs uppercase tracking-wider text-faint">
                  <tr>
                    <th className="px-5 py-3">Pattern</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Solved</th>
                    <th className="px-4 py-3">Drill Acc</th>
                    <th className="px-4 py-3">Readiness</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {readinessRows.map(({ pb, counts, drill, score }) => {
                    const meta = PRIORITY_META[pb.seniorPriority];
                    return (
                      <tr key={pb.category} className="hover:bg-raised">
                        <td className="px-5 py-3 font-medium text-ink">{pb.category}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${meta.cls}`}>{meta.label}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-subtle">
                          {counts.solved}/{counts.total}
                        </td>
                        <td className="px-4 py-3 font-mono text-subtle">
                          {drill && drill.attempts ? `${Math.round((drill.hits / drill.attempts) * 100)}% (${drill.hits}/${drill.attempts})` : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-raised">
                              <div className="h-full rounded-full bg-accent" style={{ width: `${score}%` }} />
                            </div>
                            <span className="font-mono text-accent-soft">{score}%</span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() => onOpenTopic(pb.category)}
                            className="rounded-lg border border-line-strong px-2.5 py-1 text-xs font-semibold text-accent-soft hover:bg-tint-strong"
                          >
                            Practice
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
