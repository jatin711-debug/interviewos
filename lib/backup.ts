// Backup and restore of everything this site keeps in the browser, plus the backup reminder and
// the request for protected storage. There is no server, so the backup file is the only other copy.
import { STATE_KEY, localDateKey, normalizeUserState, readUserState, type UserState } from "@/lib/storage";

const PREFIX = "interviewos:";
const META_KEY = "interviewos:backup:v1";
const RESTORED_KEY = "interviewos:restored";
/** Copies of course progress from before it moved into the main state; the pages merge them back in. */
const LEGACY_KEYS = ["interviewos:ds-course:v1", "interviewos:python-course:completed:v1", "interviewos:python-course:current:v1"];
/** Belongs to this device only: layout, backup dates, damaged copies and a mock interview in progress. */
const DEVICE_ONLY = ["interviewos:ui:", "interviewos:backup:", `${STATE_KEY}:corrupt-`, "interviewos:dsa:mock-session:", "interviewos:dsa:mock-draft:"];

const DAY_MS = 86_400_000;
const REMIND_AFTER_DAYS = 14;
const FIRST_REMINDER_ACTIVE_DAYS = 3;
const SNOOZE_DAYS = 7;
const MAX_FILE_BYTES = 20_000_000;

interface BackupMeta { lastBackupAt?: string; snoozedUntil?: string; persistAskedAt?: string }

export interface BackupFile {
  exportedAt?: string;
  state: UserState;
  /** Drafts, playground code and drill stats by storage key. Missing in files from older versions. */
  items?: Record<string, string>;
}

export interface BackupSummary { lessons: number; problems: number; flashcards: number; stories: number }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const time = (iso?: string) => { const ms = iso ? Date.parse(iso) : NaN; return Number.isNaN(ms) ? 0 : ms; };
const isBackedUp = (key: string) => key.startsWith(PREFIX) && key !== STATE_KEY && !DEVICE_ONLY.some(prefix => key.startsWith(prefix));

function backedUpItems(): Record<string, string> {
  const items: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    const value = key && isBackedUp(key) ? localStorage.getItem(key) : null;
    if (key && value !== null) items[key] = value;
  }
  return items;
}

function readMeta(): BackupMeta {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(META_KEY) || "null");
    return isRecord(raw) ? raw as BackupMeta : {};
  } catch { return {}; }
}

function writeMeta(patch: BackupMeta) {
  try { localStorage.setItem(META_KEY, JSON.stringify({ ...readMeta(), ...patch })); } catch { /* only affects reminders */ }
}

export function lastBackupAt(): string | undefined {
  const { lastBackupAt: last } = readMeta();
  return time(last) ? last : undefined;
}

/** Downloads everything as one JSON file and restarts the reminder. */
export function downloadBackup(): void {
  const exportedAt = new Date().toISOString();
  const file = { app: "interviewos", version: 2, exportedAt, state: readUserState(), items: backedUpItems() };
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `interviewos-backup-${localDateKey()}.json`;
  link.click();
  // Some browsers read the file after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  writeMeta({ lastBackupAt: exportedAt, snoozedUntil: undefined });
  window.dispatchEvent(new CustomEvent("interviewos:state-updated"));
}

/** Checks a chosen file without changing anything. Throws an Error with a message for the user. */
export async function readBackupFile(file: File): Promise<BackupFile> {
  if (file.size > MAX_FILE_BYTES) throw new Error("This file is too large to be an InterviewOS backup.");
  let raw: unknown;
  try { raw = JSON.parse(await file.text()); }
  catch { throw new Error("This file isn't valid JSON, so it can't be restored."); }
  // The oldest files hold the state itself, without a wrapper.
  const state = isRecord(raw) && isRecord(raw.state) ? raw.state : raw;
  const objectOrMissing = (value: unknown) => value === undefined || isRecord(value);
  if (!isRecord(raw) || !isRecord(state) || !isRecord(state.progress) || !objectOrMissing(state.profile) || !objectOrMissing(state.flashcards)
    || !objectOrMissing(state.studyNotes) || (state.starStories !== undefined && !Array.isArray(state.starStories))) {
    throw new Error("This doesn't look like an InterviewOS backup.");
  }
  // A damaged profile would break every page after the restore, so keep only usable fields.
  const profile = Object.fromEntries(Object.entries(state.profile ?? {}).filter(([key, value]) =>
    key === "currentStreak" || (typeof value === "string" && (!/^(targetDate|planStartDate)$/.test(key) || !Number.isNaN(Date.parse(value))))));
  const items = isRecord(raw.items)
    ? Object.fromEntries(Object.entries(raw.items).filter((entry): entry is [string, string] => isBackedUp(entry[0]) && typeof entry[1] === "string"))
    : undefined;
  const exportedAt = typeof raw.exportedAt === "string" && time(raw.exportedAt) ? raw.exportedAt : undefined;
  return { exportedAt, state: normalizeUserState({ ...state, profile } as unknown as UserState), items };
}

export function summarize(state: UserState): BackupSummary {
  return {
    lessons: new Set(state.pythonCourse?.completed).size + new Set(state.dsCourse?.completed).size,
    problems: Object.values(state.progress).filter(entry => entry?.solved).length,
    flashcards: Object.keys(state.flashcards).length,
    stories: state.starStories.length,
  };
}

/** Replaces the saved data with the backup and reloads. If it doesn't fit, everything is put back. */
export function restoreBackup(backup: BackupFile): void {
  const before = backedUpItems();
  const stateBefore = localStorage.getItem(STATE_KEY);
  const clear = (keys: string[]) => keys.forEach(key => localStorage.removeItem(key));
  try {
    // Older files have no drafts, so the drafts already in this browser stay.
    clear(backup.items ? Object.keys(before) : LEGACY_KEYS);
    localStorage.setItem(STATE_KEY, JSON.stringify(backup.state));
    for (const [key, value] of Object.entries(backup.items ?? {})) localStorage.setItem(key, value);
  } catch {
    clear(Object.keys(backedUpItems()));
    if (stateBefore === null) localStorage.removeItem(STATE_KEY);
    else localStorage.setItem(STATE_KEY, stateBefore);
    for (const [key, value] of Object.entries(before)) localStorage.setItem(key, value);
    throw new Error("The backup doesn't fit in this browser's storage. Nothing was changed.");
  }
  writeMeta({ lastBackupAt: backup.exportedAt, snoozedUntil: undefined });
  try { sessionStorage.setItem(RESTORED_KEY, "1"); } catch { /* only the confirmation message is lost */ }
  // Reload at once, so an open editor can't save its old draft over the restored one.
  window.location.reload();
}

export function restoredNoticeWaiting(): boolean {
  try { return sessionStorage.getItem(RESTORED_KEY) !== null; } catch { return false; }
}

/** True once after a restore. */
export function takeRestoredNotice(): boolean {
  try {
    const restored = sessionStorage.getItem(RESTORED_KEY) !== null;
    sessionStorage.removeItem(RESTORED_KEY);
    return restored;
  } catch { return false; }
}

/** Remind only when there is practice that no backup covers. */
export function backupIsDue(state: UserState, now: Date = new Date()): boolean {
  const meta = readMeta();
  if (time(meta.snoozedUntil) > now.getTime()) return false;
  const active = state.activityDates ?? [];
  const last = time(meta.lastBackupAt);
  if (!last) return active.length >= FIRST_REMINDER_ACTIVE_DAYS;
  const lastDay = localDateKey(new Date(last));
  return now.getTime() - last >= REMIND_AFTER_DAYS * DAY_MS && active.some(day => day > lastDay);
}

export function snoozeBackupReminder(): void {
  writeMeta({ snoozedUntil: new Date(Date.now() + SNOOZE_DAYS * DAY_MS).toISOString() });
  window.dispatchEvent(new CustomEvent("interviewos:state-updated"));
}

export type StorageProtection = "protected" | "not-protected" | "unsupported";

export async function storageProtection(): Promise<StorageProtection> {
  try {
    if (!navigator.storage?.persisted) return "unsupported";
    return await navigator.storage.persisted() ? "protected" : "not-protected";
  } catch { return "unsupported"; }
}

/** Asks the browser not to delete this site's data when it runs low on space. */
export async function protectStorage(): Promise<StorageProtection> {
  try { await navigator.storage?.persist?.(); } catch { /* the check below reports the result */ }
  return storageProtection();
}

/**
 * Asks quietly, at most once a day and only when there is something to protect. Browsers grant this
 * more readily to sites that are used often. Firefox shows a prompt, so there it waits for the button.
 */
export async function protectStorageQuietly(state: UserState): Promise<void> {
  if (!state.activityDates?.length || /firefox/i.test(navigator.userAgent)) return;
  if (Date.now() - time(readMeta().persistAskedAt) < DAY_MS || await storageProtection() !== "not-protected") return;
  writeMeta({ persistAskedAt: new Date().toISOString() });
  await protectStorage();
}
