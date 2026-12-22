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
  Flame,
  Layers3,
  MessagesSquare,
  Network,
  Settings,
  Sparkles,
  Target,
} from "lucide-react";
import type { DSACategory } from "@/data/dsa/types";
import { problemProgress } from "@/data/dsa-curriculum";
import { PATTERN_PLAYBOOKS } from "@/data/dsa-patterns";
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
  { number: "07", title: "CS fundamentals", description: "Strengthen core systems & language internals with SM-2 flashcards.", href: "/cs-fundamentals", icon: BookOpen, label: "REVIEW" },
  { number: "08", title: "Behavioral grill & STAR vault", description: "Rehearse 4+ YoE leadership/architecture stories with timed follow-up probes.", href: "/grill-me", icon: MessagesSquare, label: "REFLECT" },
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

  const loadState = () => {
    apiFetch("/api/state")
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load progress");
        return response.json() as Promise<UserState>;
      })
      .then(setState)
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
  const name = state?.profile.name?.split(" ")[0] || "there";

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
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#758890]">
          <span>YOUR WORKSPACE</span>
          <span className="text-[#52636b]">/</span>
          <span className="font-medium text-[#b2c0bf]">Overview</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 text-[#85978f]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c9f27b]" />{" "}
            {state?.profile.targetRole || "SENIOR SOFTWARE ENGINEER (4+ YOE)"}
          </span>
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("interviewos:open-settings"))}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2c3a3b] bg-[#141e23] px-2.5 py-1 text-[11px] text-[#9eb4ab] hover:border-[#4e6759] hover:text-white"
          >
            <Settings className="h-3 w-3" /> Plan &amp; backup
          </button>
        </div>
      </div>

      <header className="relative overflow-hidden rounded-[22px] border border-[#35483b] bg-[linear-gradient(135deg,#1b2c23_0%,#15211c_58%,#131d21_100%)] p-6 shadow-xl shadow-black/25 sm:p-9">
        <div className="pointer-events-none absolute -right-16 -top-28 h-72 w-72 rounded-full bg-[#c9f27b]/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div>
            <div className="mb-4 flex items-center gap-2 text-[11px] font-bold tracking-[0.15em] text-[#b6dca0]">
              <Sparkles className="h-4 w-4" /> A LITTLE PROGRESS, EVERY DAY
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.045em] text-[#f3f8f2] sm:text-4xl">
              Good to see you, {name}
              <span className="text-[#c9f27b]">.</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#b4c6b7]">
              Train pattern recognition without spoilers, drill timed mocks, and sharpen system design &amp; behavioral depth for senior rounds.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link
                href="/dsa"
                className="inline-flex items-center gap-2 rounded-xl bg-[#c9f27b] px-4 py-2.5 text-sm font-semibold text-[#172418] shadow-sm shadow-[#c9f27b]/20 transition hover:bg-[#dcffa1] active:scale-[0.98]"
              >
                Continue DSA practice <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dsa?view=patterns"
                className="inline-flex items-center gap-2 rounded-xl border border-[#6d8f5c] bg-[#22351f] px-4 py-2.5 text-sm font-semibold text-[#d9f5c0] transition hover:bg-[#2b4527]"
              >
                <Brain className="h-4 w-4" /> Pattern Lab &amp; Blind Drill
              </Link>
              <Link
                href="/python-playground"
                className="inline-flex items-center gap-2 rounded-xl border border-[#526855] bg-[#1d2c22] px-4 py-2.5 text-sm font-medium text-[#e0eee0] transition hover:bg-[#283c2b]"
              >
                <Braces className="h-4 w-4" /> Playground
              </Link>
            </div>
          </div>
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("interviewos:open-settings"))}
            className="flex items-center gap-4 rounded-xl border border-[#415348] bg-[#111c17]/80 px-5 py-4 text-left shadow-md shadow-black/20 backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-[#6d8f5c]"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2c4030] text-[#c9f27b]">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#8da393]">Your target</p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-[#e1eee0]">
                {days === null ? "Loading your plan" : `${days} days to go`}
              </p>
              <p className="mt-0.5 text-[11px] text-[#7a9282]">Click to edit date or backup</p>
            </div>
          </button>
        </div>
      </header>

      {failed && (
        <p role="alert" className="mt-4 rounded-xl border border-amber-800/60 bg-amber-950/20 px-4 py-3 text-sm text-amber-200">
          Couldn’t load your saved progress. Refresh to try again.
        </p>
      )}

      {/* KPI Strip */}
      <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Link href="/dsa" className="group rounded-2xl border border-[#29363c] bg-[#141e23] p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-[#526b57] hover:bg-[#172327]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8fa29f]">DSA solved</span>
            <ArrowUpRight className="h-4 w-4 text-[#6b817c] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#c9f27b]" />
          </div>
          <div className="mt-3 flex items-baseline gap-1 tabular-nums">
            <span className="text-2xl font-semibold text-[#eaf3ea]">{state ? solved : "—"}</span>
            <span className="text-sm text-[#778b87]">/ {problems.length}</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#243230]">
            <div className="h-full rounded-full bg-[#c9f27b] transition-all duration-500" style={{ width: `${percent}%` }} />
          </div>
        </Link>

        <Link href="/ds-course" className="group rounded-2xl border border-[#29363c] bg-[#141e23] p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-[#526b57] hover:bg-[#172327]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8fa29f]">DS course</span>
            <ArrowUpRight className="h-4 w-4 text-[#6b817c] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#c9f27b]" />
          </div>
          <div className="mt-3 flex items-baseline gap-1 tabular-nums">
            <span className="text-2xl font-semibold text-[#eaf3ea]">{state ? dsDone : "—"}</span>
            <span className="text-sm text-[#778b87]">/ {dsLessonIds.length}</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#243230]">
            <div className="h-full rounded-full bg-[#c9f27b] transition-all duration-500" style={{ width: `${dsPercent}%` }} />
          </div>
        </Link>

        <Link href="/python-course" className="group rounded-2xl border border-[#29363c] bg-[#141e23] p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-[#526b57] hover:bg-[#172327]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8fa29f]">Python course</span>
            <ArrowUpRight className="h-4 w-4 text-[#6b817c] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#c9f27b]" />
          </div>
          <div className="mt-3 flex items-baseline gap-1 tabular-nums">
            <span className="text-2xl font-semibold text-[#eaf3ea]">{state ? lessonsDone : "—"}</span>
            <span className="text-sm text-[#778b87]">/ {lessonIds.length}</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#243230]">
            <div className="h-full rounded-full bg-[#c9f27b] transition-all duration-500" style={{ width: `${coursePercent}%` }} />
          </div>
        </Link>

        <Link href="/dsa?view=review" className="group rounded-2xl border border-[#29363c] bg-[#141e23] p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-[#526b57] hover:bg-[#172327]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8fa29f]">DSA reviews due</span>
            <ArrowUpRight className="h-4 w-4 text-[#6b817c] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#c9f27b]" />
          </div>
          <p className={`mt-3 text-2xl font-semibold tabular-nums ${reviewsDue ? "text-[#c9f27b]" : "text-[#eaf3ea]"}`}>
            {reviewsDue ?? "—"}
          </p>
          <p className="mt-3 text-xs text-[#7e918d]">{reviewsDue ? "Re-solve from scratch" : "All caught up"}</p>
        </Link>

        <Link href="/cs-fundamentals" className="group rounded-2xl border border-[#29363c] bg-[#141e23] p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-[#526b57] hover:bg-[#172327]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8fa29f]">Flashcards due</span>
            <ArrowUpRight className="h-4 w-4 text-[#6b817c] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#c9f27b]" />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-[#eaf3ea]">{due ?? "—"}</p>
          <p className="mt-3 text-xs text-[#7e918d]">SM-2 active recall</p>
        </Link>

        <Link href="/grill-me" className="group rounded-2xl border border-[#29363c] bg-[#141e23] p-5 shadow-md shadow-black/15 transition hover:-translate-y-0.5 hover:border-[#526b57] hover:bg-[#172327]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8fa29f]">STAR stories</span>
            <ArrowUpRight className="h-4 w-4 text-[#6b817c] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#c9f27b]" />
          </div>
          <p className="mt-3 text-2xl font-semibold tabular-nums text-[#eaf3ea]">{state?.starStories.length ?? "—"}</p>
          <p className="mt-3 text-xs text-[#7e918d]">Ready for senior grill</p>
        </Link>
      </div>

      {/* 4+ YoE Weak Patterns + 12-Week Activity Heatmap */}
      <div className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-[#29363c] bg-[#141e23] p-5 shadow-md shadow-black/15">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#94b59c]">
                <Target className="h-3.5 w-3.5 text-[#c9f27b]" /> HIGHEST-LEVERAGE FOCUS (4+ YOE)
              </p>
              <h2 className="mt-1 text-base font-semibold text-[#eff5ef]">Patterns needing the most reps</h2>
            </div>
            <Link href="/dsa?view=patterns" className="text-xs font-semibold text-[#c9f27b] hover:underline">
              Open Pattern Lab →
            </Link>
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {focusPatterns.map((item) => (
              <Link
                key={item.category}
                href={`/dsa?topic=${encodeURIComponent(item.category)}`}
                className="group flex flex-col justify-between gap-2.5 rounded-xl border border-[#263536] bg-[#10181d] px-3.5 py-3 transition hover:border-[#5c7d5e] hover:bg-[#152124]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#e6f0e9] group-hover:text-[#c9f27b]">{item.category}</p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#7e958b]">
                      {item.done}/{item.total} solved
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#6e847b] transition group-hover:translate-x-0.5 group-hover:text-[#c9f27b]" />
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-[#1e2c2f]">
                  <div
                    className="h-full rounded-full bg-[#c9f27b]"
                    style={{ width: `${Math.round(item.ratio * 100)}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#29363c] bg-[#141e23] p-5 shadow-md shadow-black/15">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-[#94b59c]">
                <Flame className="h-3.5 w-3.5 text-[#c9f27b]" /> CONSISTENCY
              </p>
              <h2 className="mt-1 text-base font-semibold text-[#eff5ef]">Last 12 weeks</h2>
            </div>
            <span className="rounded-md bg-[#10181d] px-2 py-1 font-mono text-xs tabular-nums text-[#9cb0a7]">
              {activeLast84} active {activeLast84 === 1 ? "day" : "days"}
            </span>
          </div>
          <div className="mt-4 flex items-stretch gap-2">
            <div className="grid grid-rows-7 gap-1.5 py-0.5 font-mono text-[9px] text-[#607670]" aria-hidden="true">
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
                        ? "border-[#94cf62] bg-[#c9f27b] shadow-[0_0_8px_rgba(201,242,123,0.22)]"
                        : "border-[#223034] bg-[#0e161a] hover:border-[#394e52]"
                    } ${isToday ? "ring-1 ring-[#c9f27b]/70 ring-offset-1 ring-offset-[#141e23]" : ""}`}
                  />
                );
              })}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7c9289]">
            <span>Solves, lessons, flashcards &amp; STAR reps mark today active.</span>
            <span className="inline-flex items-center gap-1.5">
              <span>Idle</span>
              <span className="h-2.5 w-2.5 rounded-[3px] border border-[#223034] bg-[#0e161a]" />
              <span className="h-2.5 w-2.5 rounded-[3px] border border-[#94cf62] bg-[#c9f27b]" />
              <span>Active</span>
            </span>
          </div>
        </section>
      </div>

      {/* Learning Areas */}
      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.15em] text-[#94b59c]">YOUR LEARNING</p>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[#eff5ef]">Pick up where you left off</h2>
            <p className="mt-1 text-sm text-[#819590]">Choose an area or press Ctrl/Cmd+K to jump anywhere.</p>
          </div>
          <span className="hidden text-xs text-[#6f8580] sm:block">{areas.length} learning areas</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {areas.map((area) => {
            const Icon = area.icon;
            return (
              <Link
                key={area.href}
                href={area.href}
                className="group flex min-h-[162px] flex-col rounded-2xl border border-[#29363c] bg-[#141e23] p-5 transition hover:-translate-y-0.5 hover:border-[#627d63] hover:bg-[#192821]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#293a31] text-[#c4eaa3]">
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <span className="font-mono text-xs text-[#60776e]">{area.number}</span>
                </div>
                <h3 className="mt-4 text-sm font-semibold text-[#e5efe6]">{area.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-[#8da29b]">{area.description}</p>
                <div className="mt-auto flex items-center justify-between pt-4">
                  <span className="text-[10px] font-bold tracking-wider text-[#758f7e]">{area.label}</span>
                  <ArrowRight className="h-4 w-4 text-[#7e9687] transition group-hover:translate-x-1 group-hover:text-[#c9f27b]" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Collapsible Roadmap */}
      <details className="group mt-8 overflow-hidden rounded-2xl border border-[#29363c] bg-[#141e23]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 marker:content-none">
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#293a31] text-[#c9f27b]">
              <CalendarDays className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-[#e5efe6]">
                {roadmap ? `Your ${roadmap.weeks}-week roadmap` : "Your roadmap"}
              </span>
              <span className="mt-1 block text-xs text-[#82978e]">
                {roadmap
                  ? currentBlock
                    ? (
                      <>
                        Now: <span className="text-[#c9e9a8]">{currentBlock.topic}</span> · until {shortDate(currentBlock.end)}
                      </>
                    )
                    : roadmap.blocks.every((block) => block.state === "done")
                      ? "You’ve reached your target date"
                      : `Starts ${shortDate(roadmap.start)}`
                  : "A suggested sequence from foundations to interview practice"}
              </span>
            </span>
          </span>
          <ChevronDown className="h-4 w-4 text-[#82978e] transition group-open:rotate-180" />
        </summary>
        <div className="border-t border-[#29363c] px-5 pb-4">
          {roadmap ? (
            <>
              <p className="pt-4 text-xs leading-5 text-[#82978e]">
                Paced from {shortDate(roadmap.start)} to your target on{" "}
                {roadmap.target.toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" })}. Dates adjust if your target changes.
              </p>
              {roadmap.blocks.map((block, index) => (
                <Link
                  key={block.topic}
                  href={block.href}
                  aria-current={block.state === "current" ? "step" : undefined}
                  className={`grid gap-1 border-b border-[#29363c] py-4 last:border-0 sm:grid-cols-[90px_minmax(0,1fr)_130px] sm:items-center ${
                    block.state === "current" ? "-mx-5 bg-[#1b2a20] px-5" : ""
                  } ${block.state === "done" ? "opacity-60" : ""}`}
                >
                  <span className="flex items-center gap-1.5 font-mono text-xs text-[#b5d89c]">
                    {block.state === "done" ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}STEP{" "}
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium text-[#dbe6dc]">
                      {block.topic}
                      {block.state === "current" && (
                        <span className="rounded-full bg-[#c9f27b] px-2 py-0.5 text-[10px] font-bold text-[#172418]">NOW</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-[#82978e]">{block.detail}</p>
                  </div>
                  <span className="text-xs text-[#748b80] sm:text-right">
                    {shortDate(block.start)} – {shortDate(block.end)}
                  </span>
                </Link>
              ))}
            </>
          ) : (
            <p className="py-4 text-sm text-[#82978e]">Loading your plan…</p>
          )}
        </div>
      </details>
    </div>
  );
}
