"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Braces,
  CalendarDays,
  Code2,
  Database,
  Flame,
  GraduationCap,
  Layers3,
  LayoutGrid,
  Menu,
  MessagesSquare,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  User,
  X,
} from "lucide-react";
import type { UserState } from "@/lib/storage";
import { readCollapsed, writeCollapsed } from "@/lib/ui-prefs";
import { apiFetch } from "@/lib/local-api";
import { CommandPalette } from "@/components/CommandPalette";
import { SettingsModal } from "@/components/SettingsModal";
import { watchTheme } from "@/lib/theme";
import { backupIsDue, protectStorageQuietly, restoredNoticeWaiting } from "@/lib/backup";

const groups = [
  {
    label: "Workspace",
    items: [
      { name: "Overview", href: "/", icon: LayoutGrid },
      { name: "Code playground", href: "/python-playground", icon: Braces },
    ],
  },
  {
    label: "Learn and practice",
    items: [
      { name: "Python foundations", href: "/python-course", icon: GraduationCap },
      { name: "Data structures & algorithms", href: "/ds-course", icon: Layers3 },
      { name: "DSA practice", href: "/dsa", icon: Code2 },
      { name: "Low-level design", href: "/lld", icon: Layers3 },
      { name: "System design", href: "/hld", icon: Network },
      { name: "Databases", href: "/databases", icon: Database },
      { name: "CS fundamentals", href: "/cs-fundamentals", icon: BookOpen },
      { name: "Interview prep", href: "/grill-me", icon: MessagesSquare },
    ],
  },
];
const items = groups.flatMap((group) => group.items);
const tooltip =
  "pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-line bg-raised px-2.5 py-1.5 text-xs font-medium text-ink shadow-lg shadow-black/40 sidebar-collapsed:group-hover:block sidebar-collapsed:group-focus-visible:block";

function Brand({ size = "h-8 w-8" }: { size?: string }) {
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-lg bg-accent text-[13px] font-black tracking-[-0.06em] text-accent-ink`}
    >
      io
    </span>
  );
}

export function Sidebar() {
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const [profile, setProfile] = useState<UserState["profile"] | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [backupDue, setBackupDue] = useState(false);
  const current = items.find((item) => item.href === pathname);

  useLayoutEffect(() => {
    setCollapsed(readCollapsed("sidebar"));
  }, []);

  function toggle() {
    const next = !collapsed;
    writeCollapsed("sidebar", next);
    setCollapsed(next);
  }

  const refreshProfile = () => {
    apiFetch("/api/state")
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load profile");
        return response.json() as Promise<UserState>;
      })
      .then((state) => {
        setProfile(state.profile);
        setBackupDue(backupIsDue(state));
        void protectStorageQuietly(state);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshProfile();
  }, [pathname]);

  useEffect(watchTheme, []);

  // A restore reloads the page; show its result where it was started.
  useEffect(() => {
    if (restoredNoticeWaiting()) setSettingsOpen(true);
  }, []);

  // Global Cmd/Ctrl+K shortcut + custom workspace modal/state events
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    const onStateUpdated = () => refreshProfile();
    const onOpenSettings = () => setSettingsOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("interviewos:state-updated", onStateUpdated);
    window.addEventListener("interviewos:open-settings", onOpenSettings);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("interviewos:state-updated", onStateUpdated);
      window.removeEventListener("interviewos:open-settings", onOpenSettings);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  useEffect(() => {
    if (!profile?.targetDate) return;
    const update = () =>
      setDays(Math.max(0, Math.ceil((new Date(profile.targetDate).getTime() - Date.now()) / 86_400_000)));
    update();
    const interval = setInterval(update, 60_000);
    return () => clearInterval(interval);
  }, [profile?.targetDate]);

  const initials = profile?.name
    ?.split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const streak = !profile
    ? "Personal workspace"
    : profile.currentStreak
      ? `${profile.currentStreak} day streak`
      : "No streak yet";
  const targetDate = profile?.targetDate
    ? new Date(profile.targetDate).toLocaleDateString("en-CA", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "Loading…";

  return (
    <>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* Mobile Top Bar */}
      <div className="sticky top-0 z-40 border-b border-line bg-sunken/95 backdrop-blur md:hidden">
        <div className="flex h-14 items-center gap-2 px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <Brand />
            <span className="text-sm font-semibold tracking-tight text-ink">
              interview<span className="text-accent">os</span>
            </span>
          </Link>
          <span className="ml-auto truncate text-xs text-faint">{current?.name}</span>
          <button
            onClick={() => setPaletteOpen(true)}
            aria-label="Quick search"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-body active:bg-raised"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-body active:bg-raised"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
          </button>
        </div>
        {menuOpen && (
          <div aria-hidden="true" onClick={() => setMenuOpen(false)} className="fixed inset-x-0 bottom-0 top-14 bg-black/50" />
        )}
        {menuOpen && (
          <nav
            id="mobile-nav"
            aria-label="Main navigation"
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-y border-line bg-sunken px-3 pb-4 pt-2 shadow-2xl shadow-black/60"
          >
            {groups.map((group) => (
              <div key={group.label} className="mt-2">
                <p className="px-2.5 pb-1.5 pt-2 text-xs font-semibold text-faint">{group.label}</p>
                <div className="grid grid-cols-1 gap-0.5 min-[480px]:grid-cols-2">
                  {group.items.map((item) => {
                    const active = pathname === item.href;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-11 items-center gap-3 rounded-lg px-2.5 text-sm font-medium ${
                          active ? "bg-tint-strong text-accent-soft" : "text-body active:bg-raised"
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? "text-accent" : "text-faint"}`} strokeWidth={1.8} />
                        {item.name}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-line px-2.5 pt-3 text-xs text-faint">
              <span className="flex items-center gap-2">
                <CalendarDays className="h-3.5 w-3.5 text-accent" />
                {days ?? "—"} days<span className="text-faint">·</span>
                <Flame className="h-3.5 w-3.5 text-accent" />
                {streak}
              </span>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 text-accent-soft"
              >
                <Settings className="h-3.5 w-3.5" /> Settings
              </button>
            </div>
          </nav>
        )}
      </div>

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[var(--sidebar-w)] flex-col border-r border-line bg-sunken transition-[width] duration-200 md:flex">
        <div className="flex items-center gap-2 px-3 pb-3 pt-4 sidebar-collapsed:flex-col sidebar-collapsed:px-2">
          <Link
            href="/"
            className="group relative flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1 py-1 sidebar-collapsed:flex-none sidebar-collapsed:px-0"
          >
            <Brand />
            <span className="min-w-0 sidebar-collapsed:hidden">
              <span className="block text-[15px] font-bold leading-5 tracking-[-0.04em] text-ink">
                interview<span className="text-accent">os.</span>
              </span>
              <span className="block text-xs text-faint">Interview prep</span>
            </span>
            <span className={tooltip}>Overview</span>
          </Link>
          <button
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-controls="app-sidebar"
            className="group relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-faint transition hover:bg-raised hover:text-ink"
          >
            <PanelLeftClose className="h-4 w-4 sidebar-collapsed:hidden" strokeWidth={1.8} />
            <PanelLeftOpen className="hidden h-4 w-4 sidebar-collapsed:block" strokeWidth={1.8} />
            <span className="sr-only">
              <span className="sidebar-collapsed:hidden">Collapse navigation</span>
              <span className="hidden sidebar-collapsed:inline">Expand navigation</span>
            </span>
            <span className={tooltip} aria-hidden="true">
              Expand navigation
            </span>
          </button>
        </div>

        {/* Cmd+K Search Trigger */}
        <div className="px-2.5 pb-3 sidebar-collapsed:px-2">
          <button
            onClick={() => setPaletteOpen(true)}
            className="group relative flex h-9 w-full items-center gap-2 rounded-lg border border-line bg-panel px-2.5 text-xs text-faint transition hover:border-line-strong hover:text-ink sidebar-collapsed:justify-center sidebar-collapsed:px-0"
          >
            <Search className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span className="flex-1 truncate text-left sidebar-collapsed:hidden">Quick jump…</span>
            <kbd className="rounded border border-line bg-sunken px-1.5 py-0.5 font-mono text-xs text-faint sidebar-collapsed:hidden">
              ⌘K
            </kbd>
            <span className={tooltip} aria-hidden="true">
              Quick jump (Ctrl/Cmd+K)
            </span>
          </button>
        </div>

        <nav
          id="app-sidebar"
          aria-label="Main navigation"
          className="flex-1 overflow-y-auto px-2.5 pb-3 sidebar-collapsed:overflow-visible sidebar-collapsed:px-2"
        >
          {groups.map((group, index) => (
            <div key={group.label} className="mb-4">
              <p className="mb-1.5 px-2.5 text-xs font-semibold text-faint sidebar-collapsed:hidden">
                {group.label}
              </p>
              {index > 0 && <div aria-hidden="true" className="mx-2 mb-3 hidden border-t border-line sidebar-collapsed:block" />}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      aria-label={item.name}
                      className={`group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition sidebar-collapsed:justify-center sidebar-collapsed:px-0 ${
                        active ? "bg-tint-strong text-accent-soft" : "text-subtle hover:bg-raised hover:text-ink"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? "text-accent" : "text-faint group-hover:text-body"}`}
                        strokeWidth={1.8}
                      />
                      <span className="flex-1 truncate sidebar-collapsed:hidden">{item.name}</span>
                                            <span className={tooltip} aria-hidden="true">
                        {item.name}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-line px-2.5 py-3 sidebar-collapsed:px-2">
          <button
            onClick={() => setSettingsOpen(true)}
            className="group relative flex w-full items-center gap-2.5 rounded-lg border border-line bg-raised px-2.5 py-2 text-left transition hover:border-line-accent sidebar-collapsed:flex-col sidebar-collapsed:gap-0 sidebar-collapsed:px-1 sidebar-collapsed:py-1.5"
          >
            <CalendarDays className="h-4 w-4 shrink-0 text-accent sidebar-collapsed:hidden" />
            <div className="min-w-0 flex-1 sidebar-collapsed:hidden">
              <p className="text-[13px] font-semibold text-ink">
                {days ?? "—"} <span className="font-normal text-subtle">days to go</span>
              </p>
              <p className={`truncate text-xs ${backupDue ? "text-warn" : "text-faint"}`}>{backupDue ? "Backup recommended" : `Target · ${targetDate}`}</p>
            </div>
            <Settings className="h-3.5 w-3.5 shrink-0 text-faint group-hover:text-accent sidebar-collapsed:hidden" />
            <span className="hidden text-sm font-semibold leading-5 text-ink sidebar-collapsed:block">{days ?? "—"}</span>
            <span className="hidden text-xs uppercase tracking-wider text-faint sidebar-collapsed:block">days</span>
            <span className={tooltip} aria-hidden="true">
              {days ?? "—"} days to go · Click for settings &amp; backup
            </span>
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className="group relative flex w-full items-center gap-2.5 rounded-lg px-0.5 py-0.5 text-left transition hover:bg-panel sidebar-collapsed:justify-center sidebar-collapsed:px-0"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tint-strong text-xs font-bold text-accent-soft">
              {initials || <User className="h-4 w-4" />}
            </div>
            <div className="min-w-0 flex-1 sidebar-collapsed:hidden">
              <p className="truncate text-[13px] font-semibold text-ink">{profile?.name || "Your workspace"}</p>
              <p className="flex items-center gap-1 truncate text-xs text-faint">
                <Flame className="h-3 w-3 shrink-0 text-accent" /> {streak}
              </p>
            </div>
            <span className={tooltip} aria-hidden="true">
              {profile?.name || "Your workspace"} · {streak}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
