"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, CheckCircle2, Download, Settings, Upload, X } from "lucide-react";
import { apiFetch } from "@/lib/local-api";
import { STATE_KEY, readUserState, writeUserState, type UserState } from "@/lib/storage";

const ROLE_PRESETS = [
  "Senior Software Engineer (4+ YoE)",
  "SDE-2 / Backend Engineer",
  "Senior Full-Stack Engineer",
  "Staff Software Engineer",
];

const field =
  "w-full rounded-xl border border-[#2d3e3a] bg-[#0e161a] px-3 py-2 text-sm text-[#e4efe8] outline-none placeholder:text-[#657b73] focus:border-[#94b767]";

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [targetRole, setTargetRole] = useState(ROLE_PRESETS[0]);
  const [targetDate, setTargetDate] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setStatus(null);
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
      const state = readUserState();
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), state }, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `interviewos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus({ kind: "ok", text: "Downloaded JSON backup of all progress, notes, reviews, and STAR stories." });
    } catch {
      setStatus({ kind: "err", text: "Unable to export backup." });
    }
  }

  async function importBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = (parsed?.state && typeof parsed.state === "object" ? parsed.state : parsed) as UserState;
      if (!incoming || typeof incoming !== "object" || typeof incoming.progress !== "object") {
        throw new Error("Invalid backup format");
      }
      writeUserState(incoming);
      // Re-read normalized state and notify listeners
      localStorage.setItem(STATE_KEY, JSON.stringify(readUserState()));
      window.dispatchEvent(new CustomEvent("interviewos:state-updated"));
      setStatus({ kind: "ok", text: "Backup restored! Reloading workspace stats…" });
      setTimeout(() => window.location.reload(), 650);
    } catch {
      setStatus({ kind: "err", text: "Invalid JSON backup file." });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Workspace settings"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#354840] bg-[#141e23] shadow-2xl shadow-black/70"
      >
        <div className="flex items-center justify-between border-b border-[#29363c] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#263826] text-[#c9f27b]">
              <Settings className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[#f1f7f2]">Workspace Settings &amp; Backup</h2>
              <p className="text-xs text-[#849990]">Personalize your plan and back up browser progress</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close settings" className="rounded-lg p-1.5 text-[#849990] hover:bg-[#1f2e2c] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={saveProfile} className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#a3b7ae]">Your name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Jatin" maxLength={80} className={field} />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#a3b7ae]">Target role / level</label>
            <input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} maxLength={120} className={field} />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ROLE_PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset}
                  onClick={() => setTargetRole(preset)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] transition ${
                    targetRole === preset
                      ? "border-[#7ea65f] bg-[#223422] text-[#d9f7b5]"
                      : "border-[#2a3b37] bg-[#10181d] text-[#8ba097] hover:text-white"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#a3b7ae]">
              <CalendarDays className="h-3.5 w-3.5 text-[#c9f27b]" /> Target interview date
            </label>
            <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={field} />
            <p className="mt-1 text-[11px] text-[#758a82]">Your dashboard countdown and weekly roadmap automatically re-pace to this date.</p>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-[#c9f27b] px-4 py-2 text-xs font-semibold text-[#172418] transition hover:bg-[#dcffa1]"
            >
              Save settings
            </button>
          </div>
        </form>

        <div className="border-t border-[#29363c] bg-[#10181c] p-5">
          <p className="text-xs font-semibold text-[#e6f1e8]">Progress backup (localStorage)</p>
          <p className="mt-1 text-xs text-[#849990]">
            All solved problems, notes, SM-2 schedules, mock history, and STAR stories stay private in your browser. Export regularly if you switch devices.
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={exportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3c5442] bg-[#192820] px-3.5 py-2 text-xs font-semibold text-[#d7f5b1] hover:bg-[#23372a]"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON backup
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f413c] bg-[#141e23] px-3.5 py-2 text-xs font-medium text-[#b5cabd] hover:border-[#4c6356] hover:text-white"
            >
              <Upload className="h-3.5 w-3.5" /> Import JSON backup
            </button>
            <input ref={fileRef} type="file" accept="application/json" onChange={importBackup} className="hidden" />
          </div>

          {status && (
            <p
              role="status"
              className={`mt-3 flex items-center gap-1.5 text-xs ${
                status.kind === "ok" ? "text-[#c9f27b]" : "text-amber-300"
              }`}
            >
              {status.kind === "ok" && <CheckCircle2 className="h-3.5 w-3.5" />}
              {status.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
