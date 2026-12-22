"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Braces,
  Brain,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Code2,
  Database,
  Download,
  Flame,
  Layers3,
  MessagesSquare,
  Network,
  Target,
} from "lucide-react";
import { PageHeader, primaryButton, secondaryButton } from "@/components/PageHeader";
import type { DSACategory } from "@/data/dsa/types";
import { problemProgress } from "@/data/dsa-curriculum";
import { PATTERN_PLAYBOOKS } from "@/data/dsa-patterns";
import { backupIsDue, downloadBackup, lastBackupAt, snoozeBackupReminder } from "@/lib/backup";
import { dueReviews, type ProblemRef } from "@/lib/dsa-review";
import { countDueCards, type CardRef } from "@/lib/flashcard-queue";
import { buildRoadmap } from "@/lib/roadmap";
import { localDateKey, type UserState } from "@/lib/storage";
import { apiFetch } from "@/lib/local-api";

const areas = [
  { number: "01", title: "Python foundations", description: "Learn Python, Pydantic, concurrency, and CPython internals through guided lessons.", href: "/python-course", icon: BookOpen, label: "COURSE" },
  { number: "02", title: "Data structures & algorithms", description: "Interactive visualizers and step-by-step traces before tackling interview problems.", href: "/ds-course", icon: Layers3, label: "COURSE" },
  { number: "03", title: "DSA practice & Pattern Lab", description: "200 verified problems, blind pattern recognition drills, and 35-min mock screens.", href: "/dsa", icon: Code2, label: "PRACTICE" },
  { number: "04", title: "Low-level design", description: "Explore SOLID principles, design patterns, object models, and concurrency.", href: "/lld", icon: Layers3, label: "DESIGN" },
  { number: "05", title: "System design", description: "Work through distributed architecture concepts and senior case studies.", href: "/hld", icon: Network, label: "ARCHITECTURE" },
  { number: "06", title: "Database internals & SQL", description: "Storage engines, MVCC, Raft consensus, and graded SQL interview queries.", href: "/databases", icon: Database, label: "FOUNDATIONS" },
  { number: "07", title: "CS fundamentals", description: "Strengthen core systems & language internals with spaced-repetition flashcards.", href: "/cs-fundamentals", icon: BookOpen, label: "REVIEW" },
  { number: "08", title: "Interview prep", description: "Practice behavioral answers with timed follow-up questions.", href: "/grill-me", icon: MessagesSquare, label: "REFLECT" },
];

export type DashboardProblemRef = ProblemRef & { category: DSACategory };
export type DashboardCatalog = {
  problems: DashboardProblemRef[];
  flashcards: CardRef[];
  lessonIds: string[];
  dsLessonIds: string[];
};

const MUST_KNOW_PATTERNS = PATTERN_PLAYBOOKS.filter((p) => p.seniorPriority === "must-know");

export function Dashboard({ catalog }: { catalog: DashboardCatalog }) {
  const [state, setState] = useState<UserState | null>(null);
  const [failed, setFailed] = useState(false);
  const [today, setToday] = useState(0);
  const [backup, setBackup] = useState<"hidden" | "due" | "failed">("hidden");

  const loadState = () => {
    apiFetch("/api/state")
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load progress");
        return response.json() as Promise<UserState>;
      })
      .then((next) => {
        setState(next);
        setBackup(backupIsDue(next) ? "due" : "hidden");
      })
      .catch(() => setFailed(true));
  };

  useEffect(() => {
    setToday(Date.now());
    loadState();
    const onUpdate = () => loadState();
    window.addEventListener("interviewos:state-updated", onUpdate);
    return () => window.removeEventListener("interviewos:state-updated", onUpdate);
  }, []);

  const { problems, flashcards, lessonIds, dsLessonIds } = catalog;
  const solved = state ? problems.filter((problem) => problemProgress(problem, state.progress)?.solved).length : 0;
  const due = state && today ? countDueCards(flashcards, state.flashcards, today) : null;
  const days = state && today ? Math.max(0, Math.ceil((new Date(state.profile.targetDate).getTime() - today) / 86_400_000)) : null;
  const percent = Math.round((solved / problems.length) * 100);
  const lessonsDone = state ? new Set((state.pythonCourse?.completed ?? []).filter((id) => lessonIds.includes(id))).size : 0;
  const coursePercent = Math.round((lessonsDone / lessonIds.length) * 100);
  const dsDone = state ? new Set((state.dsCourse?.completed ?? []).filter((id) => dsLessonIds.includes(id))).size : 0;
  const dsPercent = dsLessonIds.length ? Math.round((dsDone / dsLessonIds.length) * 100) : 0;
  const reviewsDue = state && today ? dueReviews(problems, state.progress, today).length : null;
  const roadmap = state && today ? buildRoadmap(state.profile.planStartDate, state.profile.targetDate, new Date(today)) : null;
  const currentBlock = roadmap?.blocks.find((block) => block.state === "current");
  const shortDate = (date: Date) => date.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
  const name = state?.profile.name?.trim().split(" ")[0] || "";

  // Top 4 weakest 4+ YoE must-know patterns to guide today's session
  const focusPatterns = useMemo(() => {
    const progress = state?.progress ?? {};
    return MUST_KNOW_PATTERNS.map((pb) => {
      const catProbs = problems.filter((p) => p.category === pb.category);
      const done = catProbs.filter((p) => problemProgress(p, progress)?.solved).length;
      const ratio = catProbs.length ? done / catProbs.length : 1;
      return { category: pb.category, done, total: catProbs.length, ratio };
    })
      .sort((a, b) => a.ratio - b.ratio)
      .slice(0, 4);
  }, [problems, state?.progress]);

  // Last 12 weeks aligned to Sun–Sat calendar columns so M/W/F labels match true weekdays
  const heatmapDays = useMemo(() => {
    if (!today) return [];
    const active = new Set(state?.activityDates ?? []);
    const base = new Date(today);
    base.setHours(0, 0, 0, 0);
    const startOffset = 77 + base.getDay(); // 11 full weeks + current week back to Sunday
    const out: Array<{ key: string; active: boolean; label: string }> = [];
    for (let offset = startOffset; offset >= 0; offset--) {
      const d = new Date(base.getTime() - offset * 86_400_000);
      const key = localDateKey(d);
      out.push({
        key,
        active: active.has(key),
        label: d.toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" }),
      });
    }
    return out;
  }, [today, state?.activityDates]);

  const activeLast84 = heatmapDays.filter((d) => d.active).length;

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-12 pt-6 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title={name ? `Welcome back, ${name}` : "Welcome to InterviewOS"}
        description={`Preparing for: ${state?.profile.targetRole || "Senior Software Engineer"}. Pick up where you left off, or start with the patterns that need the most work.`}
        actions={<>
          <Link href="/dsa" className={primaryButton}>{solved ? "Continue DSA practice" : "Start DSA practice"} <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/dsa?view=patterns" className={secondaryButton}><Brain className="h-4 w-4" /> Pattern lab</Link>
          <Link href="/python-playground" className={secondaryButton}><Braces className="h-4 w-4" /> Playground</Link>
        </>}
        aside={
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("interviewos:open-settings"))}
            className="flex w-full items-center gap-4 rounded-xl border border-line bg-panel px-5 py-4 text-left transition hover:border-line-accent sm:w-80"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-tint-strong text-accent"><CalendarDays className="h-5 w-5" /></span>
            <span>
              <span className="block text-xs font-medium text-subtle">Interview date</span>
              <span className="mt-0.5 block text-base font-semibold tabular-nums text-ink">{days === null ? "Loading…" : `${days} days to go`}</span>
              <span className="mt-0.5 block text-xs text-faint">Edit your plan or back up your data</span>
            </span>
          </button>
        }
      />

      {failed && (
        <p role="alert" className="mt-4 rounded-xl border border-warn-line bg-warn-bg px-4 py-3 text-sm text-warn">
          Couldn’t load your saved progress. Refresh to try again.
        </p>
      )}

      {backup !== "hidden" && (
        <section aria-label="Backup reminder" className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-warn-line bg-warn-bg px-4 py-3">
          <p className="min-w-0 flex-1 basis-64 text-sm leading-6 text-body">
            <span className="font-semibold text-ink">Back up your progress.</span>{" "}
            {backup === "failed"
              ? "The backup could not be created. Try again from Settings."
              : `It’s saved in this browser only, and ${lastBackupAt() ? "you have practised since your last backup." : "you don’t have a backup yet."}`}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={() => { try { downloadBackup(); } catch { setBackup("failed"); } }} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover"><Download className="h-3.5 w-3.5" /> Back up now</button>
            <button type="button" onClick={snoozeBackupReminder} className="rounded-lg border border-line-strong px-3.5 py-2 text-xs font-medium text-body hover:text-ink">Remind me in a week</button>
          </div>
        </section>
      )}

      {/* KPI Strip */}
      <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Link href="/dsa" className="group rounded-2xl border border-line bg-panel p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-panel">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-faint">DSA solved</span>
            <ArrowUpRight className="h-4 w-4 text-faint transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
          </div>
          <div className="mt-3 flex items-baseline gap-1 tabular-nums">
            <span className="text-2xl font-semibold text-ink">{state ? solved : "—"}</span>
            <span className="text-sm text-faint">/ {problems.length}</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-raised">
            <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${percent}%` }} />
          </div>
        </Link>

        <Link href="/ds-course" className="group rounded-2xl border border-line bg-panel p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-panel">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-faint">DS course</span>
            <ArrowUpRight className="h-4 w-4 text-faint transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
          </div>
          <div className="mt-3 flex items-baseline gap-1 tabular-nums">
            <span className="text-2xl font-semibold text-ink">{state ? dsDone : "—"}</span>
            <span className="text-sm text-faint">/ {dsLessonIds.length}</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-raised">
            <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${dsPercent}%` }} />
          </div>
        </Link>

        <Link href="/python-course" className="group rounded-2xl border border-line bg-panel p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-panel">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-faint">Python course</span>
            <ArrowUpRight className="h-4 w-4 text-faint transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
          </div>
          <div className="mt-3 flex items-baseline gap-1 tabular-nums">
            <span className="text-2xl font-semibold text-ink">{state ? lessonsDone : "—"}</span>
            <span className="text-sm text-faint">/ {lessonIds.length}</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-raised">
            <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${coursePercent}%` }} />
          </div>
        </Link>

        <Link href="/dsa?view=review" className="group rounded-2xl border border-line bg-panel p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-panel">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-faint">DSA reviews due</span>
            <ArrowUpRight className="h-4 w-4 text-faint transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
          </div>
          <p className={`mt-3 text-2xl font-semibold tabular-nums ${reviewsDue ? "text-accent" : "text-ink"}`}>
            {reviewsDue ?? "—"}
          </p>
          <p className="mt-3 text-xs text-faint">{reviewsDue ? "Re-solve from scratch" : "All caught up"}</p>
        </Link>

        <Link href="/cs-fundamentals" className="group rounded-2xl border border-line bg-panel p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-panel">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-faint">Flashcards due</span>
            <ArrowUpRight className="h-4 w-4 text-faint transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-ink">{due ?? "—"}</p>
          <p className="mt-3 text-xs text-faint">Spaced repetition</p>
        </Link>

        <Link href="/grill-me" className="group rounded-2xl border border-line bg-panel p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-line-strong hover:bg-panel">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-faint">STAR stories</span>
            <ArrowUpRight className="h-4 w-4 text-faint transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent" />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-ink">{state?.starStories.length ?? "—"}</p>
          <p className="mt-3 text-xs text-faint">For behavioral rounds</p>
        </Link>
      </div>

      {/* 4+ YoE Weak Patterns + 12-Week Activity Heatmap */}
      <div className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-line bg-panel p-5 shadow-md shadow-black/15">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.15em] text-subtle">
                <Target className="h-3.5 w-3.5 text-accent" /> Focus next
              </p>
              <h2 className="mt-1 text-base font-semibold text-ink">Patterns needing the most reps</h2>
            </div>
            <Link href="/dsa?view=patterns" className="text-xs font-semibold text-accent hover:underline">
              Open Pattern Lab →
            </Link>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {focusPatterns.map((item) => (
              <Link
                key={item.category}
                href={`/dsa?topic=${encodeURIComponent(item.category)}`}
                className="group flex flex-col justify-between gap-2.5 rounded-xl border border-line bg-sunken px-3.5 py-3 transition hover:border-line-accent hover:bg-panel"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink group-hover:text-accent">{item.category}</p>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-faint">
                      {item.done}/{item.total} solved
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-accent" />
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-raised">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${Math.round(item.ratio * 100)}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-panel p-5 shadow-md shadow-black/15">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.15em] text-subtle">
                <Flame className="h-3.5 w-3.5 text-accent" /> CONSISTENCY
              </p>
              <h2 className="mt-1 text-base font-semibold text-ink">Last 12 weeks</h2>
            </div>
            <span className="rounded-md bg-sunken px-2 py-1 font-mono text-xs tabular-nums text-subtle">
              {activeLast84} active {activeLast84 === 1 ? "day" : "days"}
            </span>
          </div>
          <div className="mt-4 flex items-stretch gap-2">
            <div className="grid grid-rows-7 gap-1.5 py-0.5 font-mono text-xs text-faint" aria-hidden="true">
              <span></span>
              <span>M</span>
              <span></span>
              <span>W</span>
              <span></span>
              <span>F</span>
              <span></span>
            </div>
            <div
              className="grid flex-1 grid-flow-col grid-rows-7 gap-1.5"
              aria-label="12 week practice activity heatmap"
            >
              {heatmapDays.map((day, idx) => {
                const isToday = idx === heatmapDays.length - 1;
                return (
                  <div
                    key={day.key}
                    title={`${day.label}${isToday ? " (Today)" : ""}${day.active ? " · practiced" : ""}`}
                    className={`aspect-square rounded-[4px] border transition ${
                      day.active
                        ? "border-line-accent bg-accent shadow-[0_0_8px_rgba(201,242,123,0.22)]"
                        : "border-line bg-sunken hover:border-line-strong"
                    } ${isToday ? "ring-1 ring-accent/70 ring-offset-1 ring-offset-[#141e23]" : ""}`}
                  />
                );
              })}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-faint">
            <span>Solves, lessons, flashcards &amp; STAR reps mark today active.</span>
            <span className="inline-flex items-center gap-1.5">
              <span>Idle</span>
              <span className="h-2.5 w-2.5 rounded-[3px] border border-line bg-sunken" />
              <span className="h-2.5 w-2.5 rounded-[3px] border border-line-accent bg-accent" />
              <span>Active</span>
            </span>
          </div>
        </section>
      </div>

      {/* Learning Areas */}
      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.15em] text-subtle">YOUR LEARNING</p>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-ink">Pick up where you left off</h2>
            <p className="mt-1 text-sm text-faint">Choose an area or press Ctrl/Cmd+K to jump anywhere.</p>
          </div>
          <span className="hidden text-xs text-faint sm:block">{areas.length} learning areas</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {areas.map((area) => {
            const Icon = area.icon;
            return (
              <Link
                key={area.href}
                href={area.href}
                className="group flex min-h-[162px] flex-col rounded-2xl border border-line bg-panel p-5 transition hover:-translate-y-0.5 hover:border-line-accent hover:bg-tint"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-tint-strong text-accent-soft">
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <span className="font-mono text-xs text-faint">{area.number}</span>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-ink">{area.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-faint">{area.description}</p>
                <div className="mt-auto flex items-center justify-between pt-4">
                  <span className="text-xs font-bold tracking-wider text-faint">{area.label}</span>
                  <ArrowRight className="h-4 w-4 text-faint transition group-hover:translate-x-1 group-hover:text-accent" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Collapsible Roadmap */}
      <details className="group mt-8 overflow-hidden rounded-2xl border border-line bg-panel">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 marker:content-none">
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-tint-strong text-accent">
              <CalendarDays className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-ink">
                {roadmap ? `Your ${roadmap.weeks}-week roadmap` : "Your roadmap"}
              </span>
              <span className="mt-1 block text-xs text-faint">
                {roadmap
                  ? currentBlock
                    ? (
                      <>
                        Now: <span className="text-accent-soft">{currentBlock.topic}</span> · until {shortDate(currentBlock.end)}
                      </>
                    )
                    : roadmap.blocks.every((block) => block.state === "done")
                      ? "You’ve reached your target date"
                      : `Starts ${shortDate(roadmap.start)}`
                  : "A suggested sequence from foundations to interview practice"}
              </span>
            </span>
          </span>
          <ChevronDown className="h-4 w-4 text-faint transition group-open:rotate-180" />
        </summary>
        <div className="border-t border-line px-5 pb-4">
          {roadmap ? (
            <>
              <p className="pt-4 text-xs leading-5 text-faint">
                Paced from {shortDate(roadmap.start)} to your target on{" "}
                {roadmap.target.toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" })}. Dates adjust if your target changes.
              </p>
              {roadmap.blocks.map((block, index) => (
                <Link
                  key={block.topic}
                  href={block.href}
                  aria-current={block.state === "current" ? "step" : undefined}
                  className={`grid gap-1 border-b border-line py-4 last:border-0 sm:grid-cols-[90px_minmax(0,1fr)_130px] sm:items-center ${
                    block.state === "current" ? "-mx-5 bg-tint px-5" : ""
                  } ${block.state === "done" ? "opacity-60" : ""}`}
                >
                  <span className="flex items-center gap-1.5 font-mono text-xs text-accent-soft">
                    {block.state === "done" ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}STEP{" "}
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium text-body">
                      {block.topic}
                      {block.state === "current" && (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-ink">NOW</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-faint">{block.detail}</p>
                  </div>
                  <span className="text-xs text-faint sm:text-right">
                    {shortDate(block.start)} – {shortDate(block.end)}
                  </span>
                </Link>
              ))}
            </>
          ) : (
            <p className="py-4 text-sm text-faint">Loading your plan…</p>
          )}
        </div>
      </details>
    </div>
  );
}
