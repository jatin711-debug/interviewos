import type { ComponentType, ReactNode } from "react";

/** Button styles shared by page headers and toolbars. */
export const primaryButton = "inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50";
export const secondaryButton = "inline-flex items-center justify-center gap-2 rounded-lg border border-line-strong px-4 py-2.5 text-sm font-medium text-ink transition hover:border-line-accent hover:bg-raised disabled:opacity-50";

/** The top of every page: what this page is, what you can do here, and an optional side panel. */
export function PageHeader({ title, description, actions, aside }: { title: ReactNode; description: ReactNode; actions?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="flex flex-col gap-6 border-b border-line pb-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 max-w-2xl">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-3xl">{title}</h1>
        <p className="mt-2 text-[15px] leading-7 text-subtle">{description}</p>
        {actions && <div className="mt-5 flex flex-wrap gap-2.5">{actions}</div>}
      </div>
      {aside && <div className="w-full shrink-0 sm:w-auto">{aside}</div>}
    </header>
  );
}

export function ProgressCard({ label, done, total, unit, note }: { label: string; done: number | null; total: number; unit: string; note: ReactNode }) {
  const percent = total && done ? Math.round((done / total) * 100) : 0;
  return (
    <div className="w-full rounded-xl border border-line bg-panel p-4 sm:w-80">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-medium text-subtle">{label}</p>
        <p className="text-xs font-semibold tabular-nums text-accent-soft">{percent}%</p>
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">
        {done ?? "—"}
        <span className="text-sm font-normal text-faint"> / {total} {unit}</span>
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done ?? 0}>
        <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-3 text-xs text-faint">{note}</p>
    </div>
  );
}

export interface TabItem<T extends string> { id: T; label: string; icon?: ComponentType<{ className?: string }>; count?: number }

/** Switches between the views of one page. */
export function Tabs<T extends string>({ label, items, value, onChange }: { label: string; items: TabItem<T>[]; value: T; onChange: (id: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-xl border border-line bg-panel p-1">
      {items.map(({ id, label: text, icon: Icon, count }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          aria-pressed={value === id}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition ${value === id ? "bg-tint-strong text-accent-soft" : "text-subtle hover:bg-raised hover:text-ink"}`}
        >
          {Icon && <Icon className="h-4 w-4" />}
          {text}
          {count !== undefined && <span className="text-xs tabular-nums text-faint">{count}</span>}
        </button>
      ))}
    </div>
  );
}
