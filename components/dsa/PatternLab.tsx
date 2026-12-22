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
  "must-know": { label: "Must-know (4+ YoE)", cls: "border-[#5d7d45] bg-[#25331f] text-[#c9f27b]" },
  "high-yield": { label: "High-yield", cls: "border-[#4b6156] bg-[#1c2b26] text-[#bfe3cb]" },
  stretch: { label: "Stretch / Staff", cls: "border-[#5a5136] bg-[#2a271c] text-[#e7cb88]" },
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

const card = "rounded-2xl border border-[#29363c] bg-[#141e23]";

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
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.15em] text-[#b6dca0]">
              <Brain className="h-4 w-4 text-[#c9f27b]" /> 4+ YoE Pattern Recognition Engine
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#f1f7f2] sm:text-2xl">
              Recognize the right pattern in the first 60 seconds<span className="text-[#c9f27b]">.</span>
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-[#9eb2a8]">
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
                    ? "border-[#94b767] bg-[#263526] text-[#d9f7b5]"
                    : "border-[#2b3b36] bg-[#10181d] text-[#9eb2ab] hover:border-[#4b6255] hover:text-white"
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
                <h3 className="flex items-center gap-2 text-sm font-semibold text-[#eef6ef]">
                  <Sparkles className="h-4 w-4 text-[#c9f27b]" /> Step 1: Read the constraints first (click a size to filter patterns)
                </h3>
                <p className="mt-0.5 text-xs text-[#879c93]">
                  Input bounds immediately tell you the target Big-O and rule out brute-force or exponential approaches.
                </p>
              </div>
              {activeConstraint && (
                <button
                  onClick={() => setActiveConstraint(null)}
                  className="rounded-lg border border-[#3a4f44] px-2.5 py-1 text-xs text-[#c9e9a8] hover:bg-[#1e2d24]"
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
                        ? "border-[#c9f27b] bg-[#213222]"
                        : "border-[#293836] bg-[#10181c] hover:border-[#4d6656]"
                    }`}
                  >
                    <p className="font-mono text-xs font-bold text-[#c9f27b]">{rule.range}</p>
                    <p className="mt-1 text-xs font-semibold text-[#e6f1e8]">{rule.targetComplexity}</p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#849990]">{rule.note}</p>
                  </button>
                );
              })}
            </div>
            {constraintRule && (
              <p className="mt-3 rounded-lg border border-[#3b5239] bg-[#18261c] px-3.5 py-2.5 text-xs text-[#cbe6b8]">
                <strong className="text-[#c9f27b]">{constraintRule.range} → {constraintRule.targetComplexity}:</strong> {constraintRule.note}
              </p>
            )}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative min-w-[220px] flex-1">
              <span className="sr-only">Search patterns or signals</span>
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#748a82]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search signals (e.g. 'negative', 'kth', 'shortest', 'minimize max', 'subarray')..."
                className="w-full rounded-xl border border-[#2d3e3a] bg-[#10181d] py-2 pl-9 pr-3 text-sm text-[#e6f0e9] outline-none placeholder:text-[#6e847c] focus:border-[#94b767]"
              />
            </label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by input shape">
              {SHAPES.map((s) => (
                <button
                  key={s}
                  onClick={() => setShape(s)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    shape === s
                      ? "bg-[#c9f27b] font-semibold text-[#172418]"
                      : "border border-[#2b3b36] bg-[#10181d] text-[#9eb2ab] hover:border-[#4b6255] hover:text-white"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-xs text-[#8fa49a]">
              <Filter className="h-3.5 w-3.5" />
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as SeniorPriority | "all")}
                className="rounded-lg border border-[#2d3e3a] bg-[#10181d] px-2.5 py-1.5 text-xs text-[#e6f0e9] outline-none focus:border-[#94b767]"
              >
                <option value="all">All priorities ({PATTERN_PLAYBOOKS.length})</option>
                <option value="must-know">Must-know (4+ YoE)</option>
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
                    isOpen ? "border-[#56744c] bg-[#152220]" : "border-[#29363c] bg-[#141e23] hover:border-[#3e534b]"
                  }`}
                >
                  <div className="p-5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className={`rounded-md border px-2 py-0.5 font-semibold ${meta.cls}`}>{meta.label}</span>
                      <span className="rounded-md bg-[#1d2b2b] px-2 py-0.5 text-[#9eb4ab]">{pb.shape}</span>
                      <span className="ml-auto font-mono text-xs text-[#8ea49a]">
                        {stats.solved}/{stats.total} solved
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-[#f1f7f2]">{pb.category}</h3>
                    <p className="mt-1 text-sm leading-6 text-[#b3c5bc]">{pb.headline}</p>

                    <div className="mt-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#92b88f]">Recognition signals</p>
                      <ul className="mt-2 space-y-1.5">
                        {pb.signals.map((sig, i) => (
                          <li key={i} className="flex gap-2 text-xs leading-5 text-[#c6d6ce]">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#c9f27b]" />
                            <span>{rich(sig)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-3.5 rounded-xl border border-[#4c3e2a] bg-[#211d15] p-3 text-xs leading-5 text-[#e6d1a8]">
                      <strong className="font-semibold text-[#f0cb82]">Don&apos;t use when: </strong>
                      {rich(pb.notThisWhen)}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#263532] pt-3.5">
                      <button
                        onClick={() => setExpandedCat(isOpen ? null : pb.category)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#c9e9a8] hover:text-white"
                      >
                        <ChevronDown className={`h-4 w-4 transition ${isOpen ? "rotate-180" : ""}`} />
                        {isOpen ? "Hide invariant & Python skeleton" : "Show invariant & Python skeleton"}
                      </button>
                      <button
                        onClick={() => onOpenTopic(pb.category)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#243628] px-3 py-1.5 text-xs font-semibold text-[#d7f5b1] transition hover:bg-[#314a34]"
                      >
                        Practice {stats.total} problems <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="space-y-3 border-t border-[#2b3e36] bg-[#0f171b] p-5">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-[#263535] bg-[#141f23] p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#88a895]">Invariant to state out loud</p>
                          <p className="mt-1.5 text-xs leading-5 text-[#d4e2da]">{rich(pb.invariant)}</p>
                        </div>
                        <div className="rounded-xl border border-[#263535] bg-[#141f23] p-3">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#88a895]">Complexity &amp; Python toolkit</p>
                          <p className="mt-1.5 font-mono text-xs text-[#c9f27b]">{pb.complexity}</p>
                          <p className="mt-1 text-xs text-[#9eb2a8]">{pb.pythonTools}</p>
                        </div>
                      </div>
                      <div className="overflow-hidden rounded-xl border border-[#263535]">
                        <div className="border-b border-[#263535] bg-[#141e22] px-3 py-1.5 text-[11px] font-semibold text-[#9eb5a8]">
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
            <div className={`${card} p-8 text-center text-sm text-[#8fa49a]`}>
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
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#849990]">Drill accuracy</p>
              <p className="mt-1.5 text-2xl font-bold text-[#eef6ef]">
                {drillStats.attempted ? `${accuracy}%` : "—"}
                <span className="ml-2 text-xs font-normal text-[#7e948b]">
                  ({drillStats.correct}/{drillStats.attempted})
                </span>
              </p>
            </div>
            <div className={`${card} p-4`}>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#849990]">Current streak</p>
              <p className="mt-1.5 flex items-center gap-1.5 text-2xl font-bold text-[#c9f27b]">
                <Flame className="h-5 w-5" /> {drillStats.streak}
                <span className="ml-1 text-xs font-normal text-[#7e948b]">best {drillStats.bestStreak}</span>
              </p>
            </div>
            <div className={`${card} flex flex-col justify-between p-4 sm:col-span-2`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#e6f1e8]">Problem pool</p>
                  <p className="text-[11px] text-[#849990]">Category &amp; lesson tags are hidden until you commit.</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      setDrillScope("core");
                      void nextDrillQuestion("core");
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      drillScope === "core"
                        ? "bg-[#c9f27b] text-[#172418]"
                        : "border border-[#2e3f3a] bg-[#10181d] text-[#9eb2ab] hover:text-white"
                    }`}
                  >
                    4+ YoE Core
                  </button>
                  <button
                    onClick={() => {
                      setDrillScope("all");
                      void nextDrillQuestion("all");
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      drillScope === "all"
                        ? "bg-[#c9f27b] text-[#172418]"
                        : "border border-[#2e3f3a] bg-[#10181d] text-[#9eb2ab] hover:text-white"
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
            <div className={`${card} flex flex-col items-center justify-center gap-3 p-8 text-center text-sm text-[#9eb2a8]`}>
              <p>Could not load the problem prompt. Try another one.</p>
              <button
                onClick={() => void nextDrillQuestion()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#c9f27b] px-4 py-2 text-xs font-semibold text-[#172418] hover:bg-[#dcffa1]"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry prompt
              </button>
            </div>
          ) : drillLoading || !drillProblem ? (
            <div className={`${card} p-8 text-center text-sm text-[#8fa49a]`}>Loading next blind prompt…</div>
          ) : (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
              {/* Blind Problem Statement */}
              <div className={`${card} p-6`}>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md border border-[#4a624a] bg-[#1d2b1f] px-2.5 py-0.5 font-semibold text-[#c9f27b]">
                    BLIND PROMPT · CATEGORY HIDDEN
                  </span>
                  <span
                    className={
                      drillProblem.difficulty === "Easy"
                        ? "text-emerald-400"
                        : drillProblem.difficulty === "Medium"
                          ? "text-amber-400"
                          : "text-rose-400"
                    }
                  >
                    {drillProblem.difficulty}
                  </span>
                </div>
                <h3 className="mt-3 text-xl font-bold text-[#f3f8f2]">{drillProblem.title}</h3>
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#c5d4cd]">{rich(drillProblem.description)}</p>

                {drillProblem.examples.length > 0 && (
                  <div className="mt-5 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#8fa49a]">Examples</p>
                    {drillProblem.examples.slice(0, 2).map((ex, i) => (
                      <div key={i} className="rounded-xl border border-[#263536] bg-[#0e161a] p-3 font-mono text-xs leading-6">
                        <div>
                          <span className="text-[#728880]">Input: </span>
                          <span className="break-words text-[#cfe6d7]">{ex.input}</span>
                        </div>
                        <div>
                          <span className="text-[#728880]">Output: </span>
                          <span className="break-words text-[#c9f27b]">{ex.output}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8fa49a]">Constraints (read these first!)</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-xs text-[#a5b9b0]">
                    {drillProblem.constraints.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Answer & Reveal Panel */}
              <div className={`${card} flex flex-col p-6`}>
                <h4 className="text-sm font-semibold text-[#eef6ef]">1. Which pattern unlocks the optimal solution?</h4>
                <p className="mt-1 text-xs text-[#859a91]">Options include intentionally close sibling patterns.</p>
                <div className="mt-3 grid gap-2">
                  {drillOptions.map((option) => {
                    const isPicked = chosenCategory === option;
                    const isCorrect = option === drillProblem.category;
                    let cls = "border-[#2a3b38] bg-[#10181d] text-[#d2e0d9] hover:border-[#536e58]";
                    if (submitted) {
                      if (isCorrect) cls = "border-emerald-500/70 bg-emerald-950/30 text-emerald-200";
                      else if (isPicked) cls = "border-rose-500/70 bg-rose-950/30 text-rose-200";
                      else cls = "border-[#222f30] bg-[#0f161a] text-[#6d827a] opacity-70";
                    } else if (isPicked) {
                      cls = "border-[#c9f27b] bg-[#213222] text-[#e7fad0]";
                    }
                    return (
                      <button
                        key={option}
                        disabled={submitted}
                        onClick={() => setChosenCategory(option)}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${cls}`}
                      >
                        <span>{option}</span>
                        {submitted && isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                        {submitted && isPicked && !isCorrect && <XCircle className="h-4 w-4 text-rose-400" />}
                      </button>
                    );
                  })}
                </div>

                <h4 className="mt-5 text-sm font-semibold text-[#eef6ef]">2. Target time complexity (optional self-check)</h4>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {COMPLEXITY_CHOICES.map((choice) => {
                    const active = chosenComplexity === choice;
                    const match = submitted && choice === expectedComplexity;
                    return (
                      <button
                        key={choice}
                        disabled={submitted}
                        onClick={() => setChosenComplexity(active ? null : choice)}
                        className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition ${
                          match
                            ? "border-emerald-500/70 bg-emerald-950/30 text-emerald-200"
                            : active
                              ? "border-[#c9f27b] bg-[#213222] text-[#d9f7b5]"
                              : "border-[#2a3b38] bg-[#10181d] text-[#97aba3] hover:border-[#4c6356]"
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
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#c9f27b] px-4 py-2.5 text-sm font-semibold text-[#172418] transition hover:bg-[#dcffa1] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Check recognition
                      </button>
                      <button
                        onClick={() => void nextDrillQuestion()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f413c] px-3.5 py-2.5 text-xs font-medium text-[#a3b7ae] hover:bg-[#1a2726] hover:text-white"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Skip
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => void nextDrillQuestion()}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#c9f27b] px-4 py-2.5 text-sm font-semibold text-[#172418] transition hover:bg-[#dcffa1]"
                      >
                        Next blind prompt <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => onOpenProblem(drillProblem.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#4f6950] bg-[#1c2b21] px-4 py-2.5 text-xs font-semibold text-[#d7f5b1] hover:bg-[#263a2b]"
                      >
                        <Code2 className="h-3.5 w-3.5" /> Code this now
                      </button>
                    </>
                  )}
                </div>

                {/* Explanation Reveal */}
                {submitted && (
                  <div className="mt-5 space-y-3 border-t border-[#293a35] pt-4">
                    <div
                      className={`rounded-xl border p-3.5 text-xs leading-5 ${
                        chosenCategory === drillProblem.category
                          ? "border-emerald-700/60 bg-emerald-950/25 text-emerald-100"
                          : "border-amber-700/60 bg-amber-950/25 text-amber-100"
                      }`}
                    >
                      <p className="font-semibold">
                        {chosenCategory === drillProblem.category
                          ? `Spot on! This is ${drillProblem.category}.`
                          : `Pattern: ${drillProblem.category} (you picked ${chosenCategory}).`}
                      </p>
                      <p className="mt-1.5 text-[#d7e5dc]">{rich(drillProblem.patternIntuition.ruleOfThumb)}</p>
                    </div>
                    <div className="rounded-xl border border-[#283836] bg-[#10181c] p-3.5 text-xs">
                      <p className="font-semibold text-[#c9e9a8]">Why this pattern fits</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#b3c5bc]">
                        {drillProblem.patternIntuition.recognitionTriggers.map((t, i) => (
                          <li key={i}>{rich(t)}</li>
                        ))}
                      </ul>
                      <p className="mt-2.5 font-mono text-[11px] text-[#93b59f]">
                        Reference complexity: <span className="text-[#c9f27b]">{drillProblem.timeComplexity}</span> · Space:{" "}
                        <span className="text-[#bfe3cb]">{drillProblem.spaceComplexity}</span>
                      </p>
                      {PATTERN_PLAYBOOK_MAP[drillProblem.category] && (
                        <p className="mt-2 border-t border-[#243232] pt-2 text-[#9eb2a8]">
                          <strong className="text-[#e7cb88]">Watch out: </strong>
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
                <h3 className="text-base font-semibold text-[#f1f7f2]">{pair.title}</h3>
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#e7cb88]" />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#2d4236] bg-[#101b18] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#c9f27b]">{pair.left.name}</p>
                    <button
                      onClick={() => onOpenTopic(pair.left.category)}
                      className="shrink-0 whitespace-nowrap text-[11px] text-[#8cb392] hover:text-[#c9f27b]"
                    >
                      Practice →
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-[#c0d1c8]">{rich(pair.left.useWhen)}</p>
                  <p className="mt-2 font-mono text-[11px] text-[#8da89b]">{pair.left.complexity}</p>
                  <p className="mt-1.5 text-[11px] text-[#7f968b]">e.g. {pair.left.example}</p>
                </div>

                <div className="rounded-xl border border-[#3a3f4a] bg-[#111922] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#a9d6ff]">{pair.right.name}</p>
                    <button
                      onClick={() => onOpenTopic(pair.right.category)}
                      className="shrink-0 whitespace-nowrap text-[11px] text-[#84a6c2] hover:text-[#a9d6ff]"
                    >
                      Practice →
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-[#c0d1c8]">{rich(pair.right.useWhen)}</p>
                  <p className="mt-2 font-mono text-[11px] text-[#8da89b]">{pair.right.complexity}</p>
                  <p className="mt-1.5 text-[11px] text-[#7f968b]">e.g. {pair.right.example}</p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#3b503c] bg-[#18261d] p-3 text-xs leading-5 text-[#d4ebc4]">
                <span className="flex items-center gap-1.5 font-semibold text-[#c9f27b]">
                  <Lightbulb className="h-3.5 w-3.5" /> Deciding question
                </span>
                <p className="mt-1">{rich(pair.decidingQuestion)}</p>
              </div>
              <div className="mt-2.5 rounded-xl border border-[#4c3e2a] bg-[#211d15] p-3 text-xs leading-5 text-[#e4cfa6]">
                <span className="flex items-center gap-1.5 font-semibold text-[#f0cb82]">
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
            <h3 className="text-base font-semibold text-[#f1f7f2]">Highest-leverage weak spots (4+ YoE Must-Know)</h3>
            <p className="mt-1 text-xs text-[#899e94]">
              Ranked by solved ratio, SM-2 recall confidence, and blind recognition drill accuracy. Focus here first before grinding stretch topics.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {weakestMustKnow.map(({ pb, counts, score }) => (
                <button
                  key={pb.category}
                  onClick={() => onOpenTopic(pb.category)}
                  className="group rounded-xl border border-[#3d4d3e] bg-[#18251e] p-4 text-left transition hover:border-[#c9f27b]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#e7cb88]">{score}% ready</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#7f9a83] transition group-hover:translate-x-0.5 group-hover:text-[#c9f27b]" />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#eef6ef]">{pb.category}</p>
                  <p className="mt-1 text-xs text-[#8da397]">
                    {counts.solved} of {counts.total} solved
                  </p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#243429]">
                    <div className="h-full rounded-full bg-[#c9f27b]" style={{ width: `${score}%` }} />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className={`${card} overflow-hidden`}>
            <div className="border-b border-[#29363c] px-5 py-4">
              <h3 className="text-sm font-semibold text-[#f1f7f2]">All 25 patterns — readiness breakdown</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-[#263438] text-[11px] uppercase tracking-wider text-[#7e948b]">
                  <tr>
                    <th className="px-5 py-3">Pattern</th>
                    <th className="px-4 py-3">4+ YoE Tier</th>
                    <th className="px-4 py-3">Solved</th>
                    <th className="px-4 py-3">Drill Acc</th>
                    <th className="px-4 py-3">Readiness</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#223035]">
                  {readinessRows.map(({ pb, counts, drill, score }) => {
                    const meta = PRIORITY_META[pb.seniorPriority];
                    return (
                      <tr key={pb.category} className="hover:bg-[#192629]">
                        <td className="px-5 py-3 font-medium text-[#e6f0e9]">{pb.category}</td>
                        <td className="px-4 py-3">
                          <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${meta.cls}`}>{meta.label}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[#a9bdb3]">
                          {counts.solved}/{counts.total}
                        </td>
                        <td className="px-4 py-3 font-mono text-[#a9bdb3]">
                          {drill && drill.attempts ? `${Math.round((drill.hits / drill.attempts) * 100)}% (${drill.hits}/${drill.attempts})` : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#243433]">
                              <div className="h-full rounded-full bg-[#c9f27b]" style={{ width: `${score}%` }} />
                            </div>
                            <span className="font-mono text-[#c9e9a8]">{score}%</span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() => onOpenTopic(pb.category)}
                            className="rounded-lg border border-[#3a4f44] px-2.5 py-1 text-[11px] font-semibold text-[#c9e9a8] hover:bg-[#243628]"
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
