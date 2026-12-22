"use client";

import { CalendarClock, CheckCircle2, RotateCcw } from "lucide-react";
import type { DSAProblemSummary } from "@/data/dsa/types";
import { describeDue, endOfToday, type ReviewItem } from "@/lib/dsa-review";

const RATING_LABEL: Record<number, string> = { 0: "Again", 1: "Again", 2: "Again", 3: "Hard", 4: "Good", 5: "Easy" };
const difficultyColor: Record<string, string> = { Easy: "text-success", Medium: "text-warn", Hard: "text-danger" };
const UPCOMING_SHOWN = 8;
const card = "rounded-2xl border border-line bg-panel";

export function ReviewQueue({
  schedule,
  now,
  onStart,
}: {
  schedule: ReviewItem<DSAProblemSummary>[];
  now: number;
  onStart: (problem: DSAProblemSummary) => void;
}) {
  const cutoff = endOfToday(now);
  const due = schedule.filter((item) => item.dueAt <= cutoff);
  const upcoming = schedule.filter((item) => item.dueAt > cutoff).slice(0, UPCOMING_SHOWN);
  return (
    <section className="space-y-5" aria-label="Review queue">
      <div className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-tint-strong p-2.5 text-accent">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-ink">Re-solve from scratch</h2>
              <p className="mt-1 max-w-2xl text-sm text-subtle">
                Solved problems come back after a growing number of days. The category, hints and solution stay hidden until your tests pass.
              </p>
            </div>
          </div>
          {due.length > 0 && (
            <button
              onClick={() => onStart(due[0].problem)}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover"
            >
              Start next review
            </button>
          )}
        </div>
      </div>
      <div className={`${card} p-5`}>
        <h3 className="text-sm font-semibold text-ink">
          Due now <span className="ml-1 rounded-md bg-tint-strong px-2 py-0.5 text-xs text-accent">{due.length}</span>
        </h3>
        {due.length ? (
          <ul className="mt-3 divide-y divide-line">
            {due.map((item) => (
              <ReviewRow key={item.problem.id} item={item} now={now} onStart={onStart} />
            ))}
          </ul>
        ) : (
          <p className="mt-3 flex items-center gap-2 text-sm text-faint">
            <CheckCircle2 className="h-4 w-4 text-accent" />
            {schedule.length
              ? "You’re all caught up for today."
              : "Nothing to review yet. Solve a problem and rate how it felt; it will come back here."}
          </p>
        )}
      </div>
      {upcoming.length > 0 && (
        <div className={`${card} p-5`}>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <CalendarClock className="h-4 w-4 text-faint" /> Coming up
          </h3>
          <ul className="mt-3 divide-y divide-line">
            {upcoming.map((item) => (
              <ReviewRow key={item.problem.id} item={item} now={now} onStart={onStart} early />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function ReviewRow({
  item,
  now,
  onStart,
  early = false,
}: {
  item: ReviewItem<DSAProblemSummary>;
  now: number;
  onStart: (problem: DSAProblemSummary) => void;
  early?: boolean;
}) {
  const history = item.entry.review?.history ?? [];
  const last = history[history.length - 1];
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{item.problem.title}</p>
        <p className="mt-0.5 text-xs text-faint">
          {item.problem.category} · <span className={difficultyColor[item.problem.difficulty]}>{item.problem.difficulty}</span>
          {last !== undefined && <> · last rated {RATING_LABEL[last]}</>}
        </p>
      </div>
      <span className={`text-xs ${item.dueAt < now && !early ? "text-warn" : "text-faint"}`}>
        {describeDue(item.dueAt, now)}
      </span>
      <button
        onClick={() => onStart(item.problem)}
        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
          early
            ? "border border-line-strong text-body hover:border-line-strong hover:text-ink"
            : "bg-accent text-accent-ink hover:bg-accent-hover"
        }`}
      >
        {early ? "Review early" : "Re-solve"}
      </button>
    </li>
  );
}
