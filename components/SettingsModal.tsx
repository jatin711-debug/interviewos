"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, CheckCircle2, Download, Monitor, Moon, Settings, ShieldCheck, Sun, Upload, X } from "lucide-react";
import {
  downloadBackup, lastBackupAt, protectStorage, readBackupFile, restoreBackup, storageProtection, summarize, takeRestoredNotice,
  type BackupFile, type BackupSummary, type StorageProtection,
} from "@/lib/backup";
import { apiFetch } from "@/lib/local-api";
import { readUserState, type UserState } from "@/lib/storage";
import { chooseTheme, useThemeChoice, type ThemeChoice } from "@/lib/theme";

const ROLE_PRESETS = [
  "Senior Software Engineer (4+ YoE)",
  "SDE-2 / Backend Engineer",
  "Senior Full-Stack Engineer",
  "Staff Software Engineer",
];

const field =
  "w-full rounded-xl border border-line bg-sunken px-3 py-2 text-sm text-ink outline-none placeholder:text-faint focus:border-line-accent";

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });

const THEMES: Array<{ value: ThemeChoice; label: string; icon: typeof Sun }> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

const SUMMARY_ROWS: Array<[keyof BackupSummary, string]> = [
  ["lessons", "Lessons completed"],
  ["problems", "Problems solved"],
  ["flashcards", "Flashcards started"],
  ["stories", "STAR stories"],
];

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const themeChoice = useThemeChoice();
  const [name, setName] = useState("");
  const [targetRole, setTargetRole] = useState(ROLE_PRESETS[0]);
  const [targetDate, setTargetDate] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [pending, setPending] = useState<{ file: BackupFile; incoming: BackupSummary; current: BackupSummary } | null>(null);
  const [lastBackup, setLastBackup] = useState<string | undefined>(undefined);
  const [protection, setProtection] = useState<StorageProtection | null>(null);
  const [protectDenied, setProtectDenied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setStatus(takeRestoredNotice() ? { kind: "ok", text: "Backup restored." } : null);
    setPending(null);
    setProtectDenied(false);
    setLastBackup(lastBackupAt());
    void storageProtection().then(setProtection);
    void apiFetch("/api/state")
      .then((r) => r.json() as Promise<UserState>)
      .then((state) => {
        setName(state.profile.name || "");
        setTargetRole(state.profile.targetRole || ROLE_PRESETS[0]);
        setTargetDate(state.profile.targetDate ? state.profile.targetDate.slice(0, 10) : "");
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // On short screens the question or the result would open below the visible part of the dialog.
  useEffect(() => {
    if (pending || status) resultRef.current?.scrollIntoView({ block: "nearest" });
  }, [pending, status, protection, lastBackup]);

  if (!open) return null;

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    const isoDate = targetDate ? `${targetDate}T00:00:00.000Z` : undefined;
    try {
      const res = await apiFetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: {
            name: name.trim(),
            targetRole: targetRole.trim() || ROLE_PRESETS[0],
            ...(isoDate ? { targetDate: isoDate } : {}),
          },
        }),
      });
      if (!res.ok) throw new Error("Failed to save profile");
      window.dispatchEvent(new CustomEvent("interviewos:state-updated"));
      setStatus({ kind: "ok", text: "Workspace settings saved." });
    } catch {
      setStatus({ kind: "err", text: "Could not save settings. Check that date is valid." });
    }
  }

  function exportBackup() {
    try {
      downloadBackup();
      setLastBackup(lastBackupAt());
      setStatus({ kind: "ok", text: "Backup downloaded. Keep the file somewhere safe, such as a cloud drive." });
    } catch {
      setStatus({ kind: "err", text: "Could not create the backup." });
    }
  }

  async function chooseBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus(null);
    setPending(null);
    try {
      const backup = await readBackupFile(file);
      setPending({ file: backup, incoming: summarize(backup.state), current: summarize(readUserState()) });
    } catch (error) {
      setStatus({ kind: "err", text: error instanceof Error ? error.message : "Could not read this file." });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function confirmRestore() {
    if (!pending) return;
    try {
      restoreBackup(pending.file);
    } catch (error) {
      setPending(null);
      setStatus({ kind: "err", text: error instanceof Error ? error.message : "Could not restore this backup." });
    }
  }

  async function protect() {
    const result = await protectStorage();
    setProtection(result);
    setProtectDenied(result !== "protected");
  }

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Workspace settings"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-line-strong bg-panel shadow-2xl shadow-black/70"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-tint-strong text-accent">
              <Settings className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-ink">Workspace Settings &amp; Backup</h2>
              <p className="text-xs text-faint">Personalize your plan and back up your progress</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close settings" className="rounded-lg p-1.5 text-faint hover:bg-raised hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <fieldset className="border-b border-line p-5">
          <legend className="float-left mb-1.5 text-xs font-medium text-subtle">Appearance</legend>
          <div className="clear-both grid grid-cols-3 gap-2">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
                  themeChoice === value ? "border-line-accent bg-tint-strong text-ink" : "border-line bg-sunken text-subtle hover:text-ink"
                }`}
              >
                <input type="radio" name="theme" value={value} checked={themeChoice === value} onChange={() => chooseTheme(value)} className="sr-only" />
                <Icon className="h-4 w-4" aria-hidden="true" /> {label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-faint">System follows your device’s light or dark setting.</p>
        </fieldset>

        <form onSubmit={saveProfile} className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-subtle">Your name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Jatin" maxLength={80} className={field} />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-subtle">Target role / level</label>
            <input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} maxLength={120} className={field} />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ROLE_PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset}
                  onClick={() => setTargetRole(preset)}
                  className={`rounded-md border px-2 py-0.5 text-xs transition ${
                    targetRole === preset
                      ? "border-line-accent bg-tint-strong text-accent-soft"
                      : "border-line bg-sunken text-faint hover:text-ink"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-subtle">
              <CalendarDays className="h-3.5 w-3.5 text-accent" /> Target interview date
            </label>
            <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={field} />
            <p className="mt-1 text-xs text-faint">Your dashboard countdown and weekly roadmap automatically re-pace to this date.</p>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
            >
              Save settings
            </button>
          </div>
        </form>

        <div className="border-t border-line bg-sunken p-5">
          <p className="text-xs font-semibold text-ink">Your data</p>
          <p className="mt-1 text-xs leading-5 text-faint">
            Everything is saved in this browser only. A backup file holds your progress, notes, reviews, stories and code drafts, and can move them to another device.
          </p>
          <p className="mt-2 text-xs text-subtle">Last backup: <span className="font-medium text-ink">{lastBackup ? longDate(lastBackup) : "never"}</span></p>
          {protection === "protected" && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-subtle"><ShieldCheck className="h-3.5 w-3.5 text-accent" /> Protected from automatic cleanup by the browser.</p>
          )}
          {protection === "not-protected" && (
            <p className="mt-1 text-xs leading-5 text-subtle">
              {protectDenied
                ? "Your browser hasn’t agreed to protect this data yet. It may once you use the site more, so keep a recent backup."
                : <>Your browser may delete this data if it runs low on space. <button type="button" onClick={protect} className="font-semibold text-accent-soft underline hover:text-ink">Protect it</button></>}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={exportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-tint px-3.5 py-2 text-xs font-semibold text-accent-soft hover:bg-tint-strong"
            >
              <Download className="h-3.5 w-3.5" /> Download backup
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-panel px-3.5 py-2 text-xs font-medium text-body hover:border-line-strong hover:text-ink"
            >
              <Upload className="h-3.5 w-3.5" /> Restore from file
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" aria-label="Backup file" onChange={chooseBackup} className="hidden" />
          </div>

          <div ref={resultRef}>
          {pending && (
            <div role="group" aria-label="Confirm restore" className="mt-4 rounded-xl border border-warn-line bg-warn-bg p-4">
              <p className="text-sm font-semibold text-ink">
                Replace what’s in this browser{pending.file.exportedAt ? ` with the backup from ${longDate(pending.file.exportedAt)}` : ""}?
              </p>
              <table className="mt-3 w-full text-xs text-body">
                <thead>
                  <tr className="text-left text-subtle"><th className="pb-1 font-medium"><span className="sr-only">Data</span></th><th className="pb-1 text-right font-medium">This browser</th><th className="pb-1 text-right font-medium">Backup</th></tr>
                </thead>
                <tbody className="tabular-nums">
                  {SUMMARY_ROWS.map(([key, label]) => (
                    <tr key={key}><th scope="row" className="py-0.5 text-left font-normal">{label}</th><td className="text-right">{pending.current[key]}</td><td className="text-right font-semibold text-ink">{pending.incoming[key]}</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs leading-5 text-body">
                {pending.file.items
                  ? "Your current progress and drafts will be replaced, not combined."
                  : "Your current progress will be replaced, not combined. This is an older backup without code drafts, so the drafts in this browser stay."}{" "}
                Close other InterviewOS tabs first.
              </p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                <button type="button" onClick={confirmRestore} className="rounded-xl bg-warn px-3.5 py-2 text-xs font-semibold text-accent-ink">Replace my data</button>
                <button type="button" onClick={() => setPending(null)} className="rounded-xl border border-line-strong px-3.5 py-2 text-xs font-medium text-body hover:text-ink">Cancel</button>
              </div>
            </div>
          )}

          {status && (
            <p
              role="status"
              className={`mt-3 flex items-center gap-1.5 text-xs ${
                status.kind === "ok" ? "text-accent" : "text-warn"
              }`}
            >
              {status.kind === "ok" && <CheckCircle2 className="h-3.5 w-3.5" />}
              {status.text}
            </p>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
