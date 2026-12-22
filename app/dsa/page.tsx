"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Code2,
  Eye,
  EyeOff,
  Keyboard,
  ListFilter,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Shuffle,
  X,
} from "lucide-react";
import { PageHeader, ProgressCard, primaryButton, secondaryButton } from "@/components/PageHeader";
import { CodeEditor } from "@/components/CodeEditor";
import { InterviewTimer } from "@/components/InterviewTimer";
import { ResizableSplitPane } from "@/components/ResizableSplitPane";
import { LessonLinks } from "@/components/dsa/LessonLinks";
import { MockInterview } from "@/components/dsa/MockInterview";
import { PatternLab } from "@/components/dsa/PatternLab";
import { ProblemNotes } from "@/components/dsa/ProblemNotes";
import { ProblemPanel } from "@/components/dsa/ProblemPanel";
import { ReviewQueue } from "@/components/dsa/ReviewQueue";
import { DSA_PROBLEM_SUMMARIES } from "@/data/dsa/index-meta";
import { getCachedProblem, loadProblemById } from "@/data/dsa/loader";
import type { DSACategory, DSAProblem, DSAProblemSummary } from "@/data/dsa/types";
import { LEARNING_STAGES, TOPIC_GUIDES, problemProgress } from "@/data/dsa-curriculum";
import { PATTERN_PLAYBOOK_MAP } from "@/data/dsa-patterns";
import { describeDue, endOfToday, reviewDueAt, reviewSchedule } from "@/lib/dsa-review";
import type { MockSession, ProblemProgress, UserState } from "@/lib/storage";
import { readCollapsed, writeCollapsed } from "@/lib/ui-prefs";
import { apiFetch } from "@/lib/local-api";

type View = "practice" | "patterns" | "path" | "review" | "mock";
type Status = "all" | "unsolved" | "solved";
type TierFilter = "all" | "core-4yoe";
type ReviewSession = { problemId: string; passed: boolean; nextReviewDate?: string };

const VIEWS: ReadonlyArray<readonly [View, string]> = [
  ["practice", "Practice workspace"],
  ["patterns", "Pattern lab"],
  ["path", "Learning path"],
  ["review", "Review queue"],
  ["mock", "Mock interview"],
];

const categories = LEARNING_STAGES.flatMap((stage) => stage.categories);
const difficulties = ["Easy", "Medium", "Hard"] as const;
const difficultyColor: Record<string, string> = {
  Easy: "text-success",
  Medium: "text-warn",
  Hard: "text-danger",
};
const field =
  "w-full rounded-xl border border-line bg-sunken px-3 py-2 text-sm text-ink outline-none placeholder:text-faint focus:border-line-accent";
const card = "rounded-2xl border border-line bg-panel";
const practiceDraftKey = (id: string) => `interviewos:dsa:draft:${id}`;
const reviewDraftKey = (id: string) => `interviewos:dsa:review-draft:${id}`;

export default function DSADojoPage() {
  const [progress, setProgress] = useState<Record<string, ProblemProgress>>({});
  const [mockSessions, setMockSessions] = useState<MockSession[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [progressReady, setProgressReady] = useState(false);
  const [view, setView] = useState<View>("practice");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DSACategory | "all">("all");
  const [difficulty, setDifficulty] = useState<string>("all");
  const [status, setStatus] = useState<Status>("all");
  const [tier, setTier] = useState<TierFilter>("all");
  const [blindMode, setBlindMode] = useState(false);
  const [selectedId, setSelectedId] = useState(DSA_PROBLEM_SUMMARIES[0].id);
  const [loadedProblem, setLoadedProblem] = useState<DSAProblem | null>(() => getCachedProblem(DSA_PROBLEM_SUMMARIES[0].id) ?? null);
  const [review, setReview] = useState<ReviewSession | null>(null);
  const [now, setNow] = useState(0);
  const [libraryHidden, setLibraryHidden] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const drawerSearchRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    setLibraryHidden(readCollapsed("dsaLibrary"));
  }, []);
  const toggleLibrary = useCallback(() => {
    if (typeof window !== "undefined" && !window.matchMedia("(min-width: 1536px)").matches) {
      setDrawerOpen((v) => !v);
      return;
    }
    setLibraryHidden((prev) => {
      writeCollapsed("dsaLibrary", !prev);
      return !prev;
    });
  }, []);

  useEffect(() => {
    apiFetch("/api/state")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load progress");
        return res.json() as Promise<UserState>;
      })
      .then((state) => {
        setProgress(state.progress || {});
        setMockSessions(state.mockSessions || []);
      })
      .catch(() => setLoadError(true))
      .finally(() => setProgressReady(true));
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const mergeProgress = useCallback((id: string, entry: Partial<ProblemProgress>) => {
    setProgress((old) => ({ ...old, [id]: { ...(old[id] ?? { solved: false }), ...entry } }));
  }, []);

  const solvedCount = useMemo(
    () => DSA_PROBLEM_SUMMARIES.filter((p) => problemProgress(p, progress)?.solved).length,
    [progress],
  );
  const nextProblem = useMemo(
    () => DSA_PROBLEM_SUMMARIES.find((p) => !problemProgress(p, progress)?.solved),
    [progress],
  );
  const countsByTopic = useMemo(() => {
    const map: Record<string, { total: number; done: number }> = {};
    for (const p of DSA_PROBLEM_SUMMARIES) {
      const b = (map[p.category] ??= { total: 0, done: 0 });
      b.total += 1;
      if (problemProgress(p, progress)?.solved) b.done += 1;
    }
    return map;
  }, [progress]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DSA_PROBLEM_SUMMARIES.filter((p) => {
      const matchesQuery = !q || `${p.title} ${p.category}`.toLowerCase().includes(q);
      const solved = !!problemProgress(p, progress)?.solved;
      const matchesTier =
        tier === "all" || (PATTERN_PLAYBOOK_MAP[p.category]?.seniorPriority !== "stretch");
      return (
        matchesQuery &&
        matchesTier &&
        (category === "all" || p.category === category) &&
        (difficulty === "all" || p.difficulty === difficulty) &&
        (status === "all" || (status === "solved" ? solved : !solved))
      );
    });
  }, [query, tier, category, difficulty, status, progress]);

  const schedule = useMemo(() => reviewSchedule(DSA_PROBLEM_SUMMARIES, progress), [progress]);
  const dueCount = useMemo(
    () => (now ? schedule.filter((item) => item.dueAt <= endOfToday(now)).length : 0),
    [schedule, now],
  );

  const selectedSummary = useMemo(
    () => filtered.find((p) => p.id === selectedId) || filtered[0],
    [filtered, selectedId],
  );

  // Lazily load the full problem chunk only for the selected problem.
  useEffect(() => {
    const targetId = selectedSummary?.id;
    if (!targetId) {
      setLoadedProblem(null);
      return;
    }
    const cached = getCachedProblem(targetId);
    if (cached) {
      setLoadedProblem(cached);
      return;
    }
    let live = true;
    void loadProblemById(targetId).then((full) => {
      if (live && full) setLoadedProblem(full);
    });
    return () => {
      live = false;
    };
  }, [selectedSummary?.id]);

  const selected = loadedProblem && selectedSummary && loadedProblem.id === selectedSummary.id ? loadedProblem : null;
  const selectedProgress = selectedSummary ? problemProgress(selectedSummary, progress) : undefined;
  const position = selectedSummary ? filtered.findIndex((p) => p.id === selectedSummary.id) : -1;
  const reviewing = review && selectedSummary?.id === review.problemId ? review : null;
  const percent = Math.round((solvedCount / DSA_PROBLEM_SUMMARIES.length) * 100);

  const workspaceRef = useRef<HTMLDivElement>(null);
  function chooseProblem(problem: DSAProblemSummary, fromLibrary = false) {
    setSelectedId(problem.id);
    setReview(null);
    if (fromLibrary && !window.matchMedia("(min-width: 1536px)").matches) {
      requestAnimationFrame(() => workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }
  function clearFilters() {
    setQuery("");
    setCategory("all");
    setDifficulty("all");
    setStatus("all");
    setTier("all");
  }
  function openTopic(topic: DSACategory) {
    setQuery("");
    setDifficulty("all");
    setStatus("all");
    setTier("all");
    setCategory(topic);
    const first =
      DSA_PROBLEM_SUMMARIES.find((p) => p.category === topic && !problemProgress(p, progress)?.solved) ||
      DSA_PROBLEM_SUMMARIES.find((p) => p.category === topic);
    if (first) chooseProblem(first);
    setView("practice");
  }
  function startReview(problem: DSAProblemSummary) {
    try {
      localStorage.removeItem(reviewDraftKey(problem.id));
    } catch { /* ignore */ }
    clearFilters();
    setSelectedId(problem.id);
    setReview({ problemId: problem.id, passed: false });
    setView("practice");
  }
  function openProblemById(problemId: string) {
    const found = DSA_PROBLEM_SUMMARIES.find((p) => p.id === problemId);
    if (!found) return;
    clearFilters();
    chooseProblem(found);
    setView("practice");
  }

  // Deep links: /dsa?topic=<category>, /dsa?problem=<id>, /dsa?view=patterns|path|review|mock
  useEffect(() => {
    if (!progressReady) return;
    const params = new URLSearchParams(window.location.search);
    const topic = params.get("topic");
    const problem = DSA_PROBLEM_SUMMARIES.find((p) => p.id === params.get("problem"));
    const requested = params.get("view");
    if (topic && categories.includes(topic as DSACategory)) openTopic(topic as DSACategory);
    else if (problem) openProblemById(problem.id);
    if (requested === "patterns" || requested === "path" || requested === "review" || requested === "mock") {
      setView(requested);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressReady]);

  const nextDue = now
    ? schedule.find((item) => item.dueAt <= endOfToday(now) && item.problem.id !== reviewing?.problemId)
    : undefined;
  const dueAt = reviewDueAt(selectedProgress);
  const hideCategory = Boolean(blindMode || (reviewing && !reviewing.passed));
  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    (category !== "all" ? 1 : 0) +
    (difficulty !== "all" ? 1 : 0) +
    (status !== "all" ? 1 : 0) +
    (tier !== "all" ? 1 : 0);

  const pickRandomUnsolved = useCallback(() => {
    const pool = filtered.length ? filtered : DSA_PROBLEM_SUMMARIES;
    const unsolved = pool.filter((p) => !problemProgress(p, progress)?.solved && p.id !== selectedSummary?.id);
    const candidates = unsolved.length ? unsolved : pool.filter((p) => p.id !== selectedSummary?.id);
    if (!candidates.length) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setSelectedId(pick.id);
    setReview(null);
    setDrawerOpen(false);
  }, [filtered, progress, selectedSummary?.id]);

  // Focus drawer search & handle Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const t = setTimeout(() => drawerSearchRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  // Power-user keyboard shortcuts in Practice workspace
  useEffect(() => {
    if (view !== "practice") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && shortcutsOpen) {
        setShortcutsOpen(false);
        return;
      }
      if (!e.altKey || e.metaKey || e.ctrlKey) return;
      const key = e.key.toLowerCase();
      if (key === "[" || e.key === "ArrowLeft") {
        if (position > 0) {
          e.preventDefault();
          chooseProblem(filtered[position - 1]);
        }
      } else if (key === "]" || e.key === "ArrowRight") {
        if (position >= 0 && position < filtered.length - 1) {
          e.preventDefault();
          chooseProblem(filtered[position + 1]);
        }
      } else if (key === "b") {
        e.preventDefault();
        setBlindMode((v) => !v);
      } else if (key === "l") {
        e.preventDefault();
        toggleLibrary();
      } else if (key === "z") {
        e.preventDefault();
        setZenMode((v) => !v);
      } else if (key === "s") {
        e.preventDefault();
        pickRandomUnsolved();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, position, filtered, shortcutsOpen, toggleLibrary, pickRandomUnsolved]);

  const isZenPractice = zenMode && view === "practice";

  return (
    <div className={`mx-auto max-w-[1840px] px-4 sm:px-6 lg:px-7 ${isZenPractice ? "space-y-3 py-3" : "space-y-5 py-5 lg:py-7"}`}>
      {!isZenPractice && (
        <PageHeader
          title="DSA practice"
          description={`${DSA_PROBLEM_SUMMARIES.length} problems across ${categories.length} patterns, graded in your browser. Learn to spot the pattern first, then build speed.`}
          actions={<>
            {nextProblem && (
              <button onClick={() => openProblemById(nextProblem.id)} className={primaryButton}>
                {solvedCount ? "Continue practicing" : "Start practicing"} <ArrowRight className="h-4 w-4" />
              </button>
            )}
            {dueCount > 0 && (
              <button onClick={() => setView("review")} className={secondaryButton}>
                <RotateCcw className="h-4 w-4 text-accent" /> {dueCount} {dueCount === 1 ? "review" : "reviews"} due
              </button>
            )}
            <Link href="/ds-course" className={secondaryButton}><BookOpen className="h-4 w-4" /> Learn the concepts</Link>
          </>}
          aside={<ProgressCard label="Problems solved" done={solvedCount} total={DSA_PROBLEM_SUMMARIES.length} unit="solved" note={`${dueCount} due for review`} />}
        />
      )}

      {loadError && (
        <div role="alert" className="rounded-xl border border-warn-line bg-warn-bg px-4 py-3 text-sm text-warn">
          Couldn’t load saved progress. Refresh to try again.
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line">
        <div className="flex gap-6 overflow-x-auto" aria-label="DSA sections">
          {VIEWS.map(([value, label]) => (
            <button
              key={value}
              onClick={() => setView(value)}
              aria-current={view === value ? "page" : undefined}
              className={`flex items-center gap-2 whitespace-nowrap border-b-2 pb-3 text-sm font-semibold transition ${
                view === value
                  ? "border-accent text-ink"
                  : "border-transparent text-faint hover:text-ink"
              }`}
            >
              {label}
              {value === "patterns" && (
                <span className="rounded-md bg-tint-strong px-1.5 py-0.5 text-xs font-bold text-accent">NEW</span>
              )}
              {value === "review" && dueCount > 0 && (
                <span className="rounded-full bg-tint-strong px-1.5 text-xs text-accent">{dueCount}</span>
              )}
            </button>
          ))}
        </div>
        {view !== "mock" && (
          <div className="pb-2">
            <InterviewTimer initialMinutes={35} label="Practice timer" />
          </div>
        )}
      </div>

      {/* PATTERN LAB */}
      {view === "patterns" && (
        <PatternLab
          summaries={DSA_PROBLEM_SUMMARIES}
          progress={progress}
          loadProblem={loadProblemById}
          onOpenTopic={openTopic}
          onOpenProblem={openProblemById}
        />
      )}

      {/* LEARNING PATH */}
      {view === "path" && (
        <section className="space-y-6" aria-label="DSA learning path">
          <div className={`${card} p-5 sm:p-6`}>
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-tint-strong p-2.5 text-accent">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">How to work through a problem</h2>
                <p className="mt-1 text-sm text-subtle">
                  Senior interviews reward structured thinking under time pressure, not memorized solutions.
                </p>
              </div>
            </div>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-line bg-sunken p-4">
                <h3 className="text-sm font-semibold text-ink">1. Constraints → Complexity</h3>
                <p className="mt-1 text-xs leading-5 text-subtle">
                  Read n first. n ≤ 10⁵ rules out O(n²); n ≤ 20 suggests backtracking or a bitmask; negative numbers rule out a plain sliding window.
                </p>
              </div>
              <div className="rounded-xl border border-line bg-sunken p-4">
                <h3 className="text-sm font-semibold text-ink">2. Invariant → Edge Cases</h3>
                <p className="mt-1 text-xs leading-5 text-subtle">
                  State the loop or recursion invariant out loud and dry-run empty, single-element, duplicate, and skewed inputs before coding.
                </p>
              </div>
              <div className="rounded-xl border border-line bg-sunken p-4">
                <h3 className="text-sm font-semibold text-ink">3. Blind Drill &amp; Spaced Re-solve</h3>
                <p className="mt-1 text-xs leading-5 text-subtle">
                  Use the pattern lab to practice recognizing patterns, then re-solve problems from scratch when they return in your review queue.
                </p>
              </div>
            </div>
            <p className="mt-4 rounded-xl border border-line-strong bg-tint px-4 py-3 text-xs leading-5 text-body">
              <span className="font-semibold text-ink">Interviewing for a mid-level or senior role?</span> Master Stages 01–04 thoroughly (including Medium/Hard Trees, Graphs, Binary Search on Answer, Monotonic Stack, DP, and Design-DSA), then use Stages 05–06 for Staff-level stretch rounds.
            </p>
          </div>

          {LEARNING_STAGES.map((stage) => (
            <div key={stage.title}>
              <div className="mb-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base font-semibold text-ink">{stage.title}</h2>
                  {stage.focus === "core" ? (
                    <span className="rounded-md bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent">
                      Core
                    </span>
                  ) : (
                    <span className="rounded-md bg-raised px-2 py-0.5 text-xs font-semibold text-subtle">
                      Stretch · after the core
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-faint">{stage.subtitle}</p>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {stage.categories.map((topic) => {
                  const counts = countsByTopic[topic] ?? { total: 0, done: 0 };
                  const guide = TOPIC_GUIDES[topic];
                  return (
                    <div
                      key={topic}
                      className="group flex h-full flex-col rounded-2xl border border-line bg-panel transition hover:border-line-accent hover:bg-raised"
                    >
                      <button
                        onClick={() => openTopic(topic)}
                        className="flex flex-1 flex-col rounded-t-2xl p-4 pb-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <div className="flex w-full items-start justify-between gap-3">
                          <h3 className="font-semibold text-ink group-hover:text-accent">{topic}</h3>
                          <ArrowRight className="h-4 w-4 shrink-0 text-faint group-hover:text-accent" />
                        </div>
                        <p className="mt-2 text-sm leading-5 text-subtle">{guide?.summary}</p>
                        <p className="mt-2.5 text-xs leading-5 text-faint">{guide?.learn}</p>
                        <div className="mt-auto flex w-full items-center gap-3 pt-4">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
                            <div
                              className="h-full rounded-full bg-accent"
                              style={{ width: `${counts.total ? (counts.done / counts.total) * 100 : 0}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs text-faint">
                            {counts.done}/{counts.total}
                          </span>
                        </div>
                      </button>
                      <LessonLinks topic={topic} className="border-t border-line px-4 py-2.5" />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* REVIEW QUEUE */}
      {view === "review" && <ReviewQueue schedule={schedule} now={now} onStart={startReview} />}

      {/* MOCK INTERVIEW */}
      {view === "mock" &&
        (progressReady ? (
          <MockInterview
            summaries={DSA_PROBLEM_SUMMARIES}
            loadProblem={loadProblemById}
            progress={progress}
            sessions={mockSessions}
            onProgress={mergeProgress}
            onSessionsSaved={setMockSessions}
            onOpenProblem={openProblemById}
          />
        ) : (
          <div className={`${card} p-6 text-sm text-faint`}>Loading your workspace…</div>
        ))}

      {/* PRACTICE WORKSPACE */}
      {view === "practice" && (() => {
        const renderLibraryBody = (isDrawer: boolean) => (
          <>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-ink">Problem library</h2>
                <p className="mt-0.5 text-xs tabular-nums text-faint">
                  {filtered.length} of {DSA_PROBLEM_SUMMARIES.length} problems
                </p>
              </div>
              <button
                onClick={() => (isDrawer ? setDrawerOpen(false) : toggleLibrary())}
                aria-label={isDrawer ? "Close problem drawer" : "Hide problem library"}
                title={isDrawer ? "Close (Esc)" : "Hide the library (Alt+L)"}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-faint transition hover:bg-raised hover:text-ink"
              >
                {isDrawer ? <X className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                <span>{isDrawer ? "Close" : "Hide"}</span>
              </button>
            </div>
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setTier("all")}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    tier === "all"
                      ? "bg-tint-strong text-accent-soft"
                      : "border border-line bg-sunken text-faint hover:text-ink"
                  }`}
                >
                  All ({DSA_PROBLEM_SUMMARIES.length})
                </button>
                <button
                  onClick={() => setTier("core-4yoe")}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    tier === "core-4yoe"
                      ? "bg-tint-strong text-accent-soft"
                      : "border border-line bg-sunken text-faint hover:text-ink"
                  }`}
                >
                  Core
                </button>
              </div>
              <label className="relative block">
                <span className="sr-only">Search problems</span>
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-faint" />
                <input
                  ref={isDrawer ? drawerSearchRef : undefined}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search problems or patterns..."
                  className={`${field} pl-9`}
                />
              </label>
              <label className="block">
                <span className="sr-only">Filter by topic</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as DSACategory | "all")}
                  className={field}
                >
                  <option value="all">All topics ({categories.length})</option>
                  {categories.map((c) => (
                    <option value={c} key={c}>
                      {c} ({countsByTopic[c]?.total ?? 0})
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="sr-only">Filter by difficulty</span>
                  <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className={field}>
                    <option value="all">Any difficulty</option>
                    {difficulties.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="sr-only">Filter by status</span>
                  <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className={field}>
                    <option value="all">Any status</option>
                    <option value="unsolved">Unsolved</option>
                    <option value="solved">Solved</option>
                  </select>
                </label>
              </div>
              {activeFilterCount > 0 && (
                <button
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                >
                  <X className="h-3 w-3" /> Clear {activeFilterCount} active {activeFilterCount === 1 ? "filter" : "filters"}
                </button>
              )}
            </div>
            <div
              className={`mt-3 space-y-1 overflow-y-auto border-t border-line pt-3 ${
                isDrawer ? "min-h-0 flex-1" : "max-h-[calc(100vh-20rem)] min-h-[380px]"
              }`}
            >
              {filtered.map((p) => {
                const isSelected = selectedSummary?.id === p.id;
                const solved = problemProgress(p, progress)?.solved;
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      chooseProblem(p, !isDrawer);
                      if (isDrawer) setDrawerOpen(false);
                    }}
                    aria-pressed={isSelected}
                    className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition ${
                      isSelected
                        ? "bg-tint-strong ring-1 ring-line-accent/60"
                        : "hover:bg-raised"
                    }`}
                  >
                    {solved ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[13px] font-medium ${isSelected ? "text-ink" : "text-body"}`}>
                        {p.title}
                      </span>
                      {!blindMode && <span className="mt-0.5 block text-xs text-faint">{p.category}</span>}
                    </span>
                    <span className={`pt-0.5 text-xs font-medium ${difficultyColor[p.difficulty]}`}>{p.difficulty}</span>
                  </button>
                );
              })}
              {!filtered.length && (
                <div className="py-8 text-center text-sm text-faint">
                  <p>No problems match these filters.</p>
                  <button onClick={clearFilters} className="mt-3 text-accent hover:underline">
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          </>
        );

        return (
          <div className="grid items-start gap-4 2xl:grid-cols-[300px_minmax(0,1fr)] 2xl:library-collapsed:grid-cols-1">
            {/* Slide-Over Problem Library Drawer for screens narrower than 2xl */}
            {drawerOpen && (
              <div className="fixed inset-0 z-50 flex 2xl:hidden" role="dialog" aria-modal="true" aria-label="Problem library">
                <div
                  aria-hidden="true"
                  onClick={() => setDrawerOpen(false)}
                  className="fixed inset-0 bg-black/65 backdrop-blur-xs"
                />
                <aside
                  id="dsa-problem-drawer"
                  className="relative z-10 flex h-full w-full max-w-[360px] flex-col border-r border-line bg-panel p-4 shadow-2xl shadow-black/60 animate-fadeIn"
                >
                  {renderLibraryBody(true)}
                </aside>
              </div>
            )}

            {/* Docked Problem Library on 2xl+ screens */}
            <aside
              id="dsa-problem-library"
              className={`${card} hidden p-4 2xl:block 2xl:library-collapsed:hidden`}
              aria-label="Problem library"
            >
              {renderLibraryBody(false)}
            </aside>

            {selectedSummary ? (
              <div ref={workspaceRef} className="min-w-0 scroll-mt-20 space-y-3 md:scroll-mt-4">
                {/* Top Workspace Control Bar */}
                <div className={`${card} relative flex flex-wrap items-center justify-between gap-2 px-3 py-2 shadow-md shadow-black/15`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* Drawer trigger on <2xl viewports */}
                    <button
                      onClick={() => setDrawerOpen(true)}
                      aria-expanded={drawerOpen}
                      aria-controls="dsa-problem-drawer"
                      title="Browse & filter problems (Alt+L)"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-sunken px-2.5 py-1.5 text-xs font-semibold text-body transition hover:border-line-strong hover:text-ink 2xl:hidden"
                    >
                      <ListFilter className="h-3.5 w-3.5 text-accent" />
                      <span>Problems</span>
                      <span className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs tabular-nums text-subtle">
                        {filtered.length}
                      </span>
                      {activeFilterCount > 0 && (
                        <span className="h-1.5 w-1.5 rounded-full bg-accent" title={`${activeFilterCount} active filters`} />
                      )}
                    </button>

                    {/* Docked sidebar unhide trigger on 2xl+ when collapsed */}
                    <button
                      onClick={toggleLibrary}
                      aria-expanded={!libraryHidden}
                      aria-controls="dsa-problem-library"
                      title="Show problem library (Alt+L)"
                      className="hidden items-center gap-1.5 rounded-lg border border-line bg-sunken px-2.5 py-1.5 text-xs font-semibold text-body transition hover:border-line-strong hover:text-ink 2xl:library-collapsed:inline-flex"
                    >
                      <PanelLeftOpen className="h-3.5 w-3.5 text-accent" />
                      <span>Problems</span>
                      <span className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs tabular-nums text-subtle">
                        {filtered.length}
                      </span>
                    </button>

                    <button
                      onClick={() => setBlindMode((v) => !v)}
                      aria-pressed={blindMode}
                      title="Hide category badges & topic links (Alt+B)"
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                        blindMode
                          ? "border-line-accent bg-tint-strong text-accent-soft"
                          : "border-line bg-sunken text-subtle hover:border-line-strong hover:text-ink"
                      }`}
                    >
                      {blindMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      <span>{blindMode ? "Blind ON" : "Blind mode"}</span>
                    </button>

                    <button
                      onClick={pickRandomUnsolved}
                      title="Jump to a random unsolved problem (Alt+S)"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-sunken px-2.5 py-1.5 text-xs font-medium text-subtle transition hover:border-line-strong hover:text-ink"
                    >
                      <Shuffle className="h-3.5 w-3.5 text-accent" />
                      <span className="hidden sm:inline">Random</span>
                    </button>

                    <button
                      onClick={() => setZenMode((v) => !v)}
                      aria-pressed={zenMode}
                      title={zenMode ? "Show header banner (Alt+Z)" : "Zen workspace: hide banner for max coding space (Alt+Z)"}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        zenMode
                          ? "border-line-accent bg-tint-strong text-accent-soft"
                          : "border-line bg-sunken text-subtle hover:border-line-strong hover:text-ink"
                      }`}
                    >
                      {zenMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                      <span className="hidden md:inline">{zenMode ? "Exit Zen" : "Zen"}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 text-xs text-faint">
                    <div className="relative">
                      <button
                        onClick={() => setShortcutsOpen((v) => !v)}
                        aria-expanded={shortcutsOpen}
                        title="Workspace keyboard shortcuts"
                        className={`rounded-lg p-1.5 transition hover:bg-raised hover:text-ink ${
                          shortcutsOpen ? "bg-tint-strong text-accent" : "text-faint"
                        }`}
                      >
                        <Keyboard className="h-4 w-4" />
                      </button>
                      {shortcutsOpen && (
                        <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-xl border border-line bg-panel p-3 text-xs shadow-2xl shadow-black/60 animate-fadeIn">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="font-semibold text-ink">Keyboard shortcuts</span>
                            <button onClick={() => setShortcutsOpen(false)} className="text-faint hover:text-ink">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <dl className="space-y-1.5 text-xs">
                            {[
                              ["Ctrl/Cmd + Enter", "Run tests / scratch"],
                              ["Ctrl/Cmd + K", "Command palette"],
                              ["Alt + [ / ]", "Prev / Next problem"],
                              ["Alt + L", "Toggle problem list"],
                              ["Alt + B", "Toggle Blind mode"],
                              ["Alt + S", "Random unsolved"],
                              ["Alt + Z", "Toggle Zen mode"],
                            ].map(([keys, desc]) => (
                              <div key={keys} className="flex items-center justify-between gap-2">
                                <span className="text-subtle">{desc}</span>
                                <kbd className="rounded border border-line bg-sunken px-1.5 py-0.5 font-mono text-xs text-accent">
                                  {keys}
                                </kbd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      )}
                    </div>

                    {position >= 0 && (
                      <span className="mx-1 font-mono tabular-nums text-subtle">
                        {position + 1} / {filtered.length}
                      </span>
                    )}
                    <button
                      onClick={() => position > 0 && chooseProblem(filtered[position - 1])}
                      disabled={position <= 0}
                      aria-label="Previous problem"
                      title="Previous problem (Alt+[)"
                      className="rounded-lg border border-transparent p-1.5 transition hover:border-line hover:bg-raised hover:text-ink disabled:opacity-30"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => position >= 0 && position < filtered.length - 1 && chooseProblem(filtered[position + 1])}
                      disabled={position < 0 || position >= filtered.length - 1}
                      aria-label="Next problem"
                      title="Next problem (Alt+])"
                      className="rounded-lg border border-transparent p-1.5 transition hover:border-line hover:bg-raised hover:text-ink disabled:opacity-30"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {reviewing && (
                  <div
                    role="status"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-strong bg-tint px-4 py-3 text-sm"
                  >
                    <p className="flex items-center gap-2 text-accent-soft">
                      <RotateCcw className="h-4 w-4 text-accent" />
                      {reviewing.nextReviewDate ? (
                        <>
                          Review done. Next one on{" "}
                          {new Date(reviewing.nextReviewDate).toLocaleDateString("en-CA", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}
                          .
                        </>
                      ) : (
                        <>Review: re-solve from starter code. Pattern, hints &amp; solution unlock once your tests pass.</>
                      )}
                    </p>
                    <div className="flex items-center gap-2">
                      {reviewing.nextReviewDate && nextDue && (
                        <button
                          onClick={() => startReview(nextDue.problem)}
                          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
                        >
                          Next due review
                        </button>
                      )}
                      <button
                        onClick={() => setReview(null)}
                        className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-body hover:bg-tint-strong"
                      >
                        <X className="h-3.5 w-3.5" /> Exit review
                      </button>
                    </div>
                  </div>
                )}

                {selected ? (
                  <ResizableSplitPane
                    storageKey="interviewos:ui:dsa-split"
                    defaultRatio={44}
                    desktopHeightClass={
                      isZenPractice
                        ? "lg:h-[calc(100vh-7.75rem)] lg:min-h-[580px]"
                        : "lg:h-[calc(100vh-5.5rem)] lg:min-h-[600px]"
                    }
                    left={
                      <ProblemPanel
                        fill
                        key={`${selected.id}:${reviewing ? "review" : "practice"}`}
                        problem={selected}
                        solved={!!selectedProgress?.solved}
                        hideCategory={hideCategory}
                        lockedTabs={reviewing && !reviewing.passed ? ["intuition", "solution"] : []}
                        lockedReason="Unlocks when your tests pass"
                        status={dueAt !== null && now ? <>Next review: {describeDue(dueAt, now).toLowerCase()}</> : undefined}
                      >
                        {progressReady && (
                          <ProblemNotes
                            key={selected.id}
                            problemId={selected.id}
                            initialNotes={selectedProgress?.notes}
                            onChange={(notes) => mergeProgress(selected.id, { notes })}
                          />
                        )}
                      </ProblemPanel>
                    }
                    right={
                      !progressReady ? (
                        <div className={`${card} flex h-full items-center justify-center p-6 text-sm text-faint`}>
                          Loading your workspace…
                        </div>
                      ) : (
                        <CodeEditor
                          fill
                          sessionKey={`${selected.id}:${reviewing ? "review" : "practice"}`}
                          initialCode={selected.starterCode}
                          savedCode={reviewing ? undefined : selectedProgress?.userCode}
                          draftKey={reviewing ? reviewDraftKey(selected.id) : practiceDraftKey(selected.id)}
                          runWrapper={selected.runWrapper}
                          problemId={selected.id}
                          onSuccess={(saved) => mergeProgress(selected.id, saved)}
                          onResult={
                            reviewing
                              ? (passed) => {
                                  if (passed)
                                    setReview((r) => (r && r.problemId === selected.id ? { ...r, passed: true } : r));
                                }
                              : undefined
                          }
                          onRated={(entry) => {
                            mergeProgress(selected.id, entry);
                            if (reviewing) {
                              setReview((r) =>
                                r && r.problemId === selected.id
                                  ? { ...r, passed: true, nextReviewDate: entry.review?.nextReviewDate }
                                  : r,
                              );
                            }
                          }}
                        />
                      )
                    }
                  />
                ) : (
                  <div className={`${card} p-8 text-center text-sm text-faint`}>Loading problem details…</div>
                )}
              </div>
            ) : (
              <div className="flex min-h-[400px] flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-panel p-8 text-center">
                <Code2 className="h-8 w-8 text-faint" />
                <h2 className="mt-4 font-semibold text-ink">No problem selected</h2>
                <p className="mt-2 text-sm text-faint">Adjust your filters to find a problem.</p>
                <button onClick={clearFilters} className="mt-4 flex items-center gap-1 text-sm text-accent hover:underline">
                  <X className="h-4 w-4" /> Clear filters
                </button>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
