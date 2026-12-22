"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Braces,
  Brain,
  Code2,
  Compass,
  Database,
  Layers3,
  LayoutGrid,
  MessagesSquare,
  Network,
  Search,
  Settings,
  Timer,
  X,
} from "lucide-react";
import { DSA_PROBLEM_SUMMARIES } from "@/data/dsa/index-meta";
import { LEARNING_STAGES } from "@/data/dsa-curriculum";

type CommandItem = {
  id: string;
  label: string;
  subtitle: string;
  group: "Quick Actions" | "Workspace" | "DSA Patterns" | "DSA Problems";
  href?: string;
  action?: () => void;
  badge?: string;
};

const ALL_TOPICS = LEARNING_STAGES.flatMap((s) => s.categories);

export function CommandPalette({
  open,
  onClose,
  onOpenSettings,
}: {
  open: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const baseItems: CommandItem[] = useMemo(
    () => [
      { id: "act-patterns", label: "Open Pattern Lab & Blind Drill", subtitle: "Train which pattern to pick without spoilers", group: "Quick Actions", href: "/dsa?view=patterns", badge: "4+ YoE" },
      { id: "act-mock", label: "Start Blind Mock Interview", subtitle: "35-min timed coding screen with category hidden", group: "Quick Actions", href: "/dsa?view=mock", badge: "35m" },
      { id: "act-review", label: "Open Spaced Review Queue", subtitle: "Re-solve due DSA problems from scratch", group: "Quick Actions", href: "/dsa?view=review" },
      { id: "act-settings", label: "Workspace Settings & Backup", subtitle: "Edit target role, interview date, or export/import JSON", group: "Quick Actions", action: () => { onClose(); onOpenSettings(); } },
      { id: "nav-home", label: "Overview Dashboard", subtitle: "Progress, heatmap, weak patterns & roadmap", group: "Workspace", href: "/" },
      { id: "nav-dsa", label: "DSA Practice Dojo", subtitle: `${DSA_PROBLEM_SUMMARIES.length} coding problems with browser Python`, group: "Workspace", href: "/dsa" },
      { id: "nav-ds-course", label: "Data Structures & Algorithms Course", subtitle: "Interactive visualizers and guided lessons", group: "Workspace", href: "/ds-course" },
      { id: "nav-python", label: "Python Foundations Course", subtitle: "Idiomatic Python, Pydantic, concurrency & internals", group: "Workspace", href: "/python-course" },
      { id: "nav-playground", label: "Code Playground", subtitle: "Scratchpad in Python & JavaScript", group: "Workspace", href: "/python-playground" },
      { id: "nav-lld", label: "Low-Level Design Lab", subtitle: "SOLID, design patterns, OOP systems & concurrency", group: "Workspace", href: "/lld" },
      { id: "nav-hld", label: "System Design Studio (HLD)", subtitle: "Distributed architecture concepts & guided case studies", group: "Workspace", href: "/hld" },
      { id: "nav-db", label: "Database Internals & SQL Lab", subtitle: "MVCC, B-Trees, LSM, Raft & graded SQL challenges", group: "Workspace", href: "/databases" },
      { id: "nav-cs", label: "CS Fundamentals & Flashcards", subtitle: "SM-2 flashcards for Python, DSA, Go, Rust, OS", group: "Workspace", href: "/cs-fundamentals" },
      { id: "nav-grill", label: "Behavioral Grill & STAR Vault", subtitle: "4+ YoE senior questions, follow-up probes & STAR stories", group: "Workspace", href: "/grill-me" },
      ...ALL_TOPICS.map<CommandItem>((topic) => ({
        id: `topic-${topic}`,
        label: topic,
        subtitle: "Jump to pattern problems in DSA Dojo",
        group: "DSA Patterns",
        href: `/dsa?topic=${encodeURIComponent(topic)}`,
      })),
      ...DSA_PROBLEM_SUMMARIES.map<CommandItem>((p) => ({
        id: `prob-${p.id}`,
        label: p.title,
        subtitle: p.category,
        group: "DSA Problems",
        href: `/dsa?problem=${encodeURIComponent(p.id)}`,
        badge: p.difficulty,
      })),
    ],
    [onClose, onOpenSettings],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return baseItems.slice(0, 14);
    return baseItems
      .filter((item) => `${item.label} ${item.subtitle} ${item.group}`.toLowerCase().includes(q))
      .slice(0, 24);
  }, [baseItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  function runItem(item: CommandItem) {
    if (item.action) {
      item.action();
      return;
    }
    if (item.href) {
      onClose();
      router.push(item.href);
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => Math.min(results.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "Enter" && results[activeIndex]) {
        e.preventDefault();
        runItem(results[activeIndex]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, results, activeIndex, onClose]);

  if (!open) return null;

  const iconFor = (item: CommandItem) => {
    if (item.id === "act-patterns") return Brain;
    if (item.id === "act-mock") return Timer;
    if (item.id === "act-settings") return Settings;
    if (item.id === "nav-home") return LayoutGrid;
    if (item.id === "nav-playground") return Braces;
    if (item.id === "nav-hld") return Network;
    if (item.id === "nav-lld") return Layers3;
    if (item.id === "nav-db") return Database;
    if (item.id === "nav-grill") return MessagesSquare;
    if (item.id === "nav-cs" || item.id === "nav-python" || item.id === "nav-ds-course") return BookOpen;
    if (item.group === "DSA Patterns") return Compass;
    return Code2;
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick search"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#354840] bg-[#121c20] shadow-2xl shadow-black/70"
      >
        <div className="flex items-center gap-3 border-b border-[#263536] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[#c9f27b]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any DSA problem, pattern, course, HLD, LLD, or action…"
            className="w-full bg-transparent text-sm text-[#eef6ef] outline-none placeholder:text-[#6f857d]"
          />
          <button
            onClick={onClose}
            aria-label="Close search"
            className="rounded-lg p-1 text-[#7e948b] hover:bg-[#1e2c2a] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#7f968b]">No matches for &ldquo;{query}&rdquo;.</p>
          ) : (
            results.map((item, idx) => {
              const Icon = iconFor(item);
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runItem(item)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    active ? "bg-[#233526] text-[#e7fad0]" : "text-[#c5d4cd] hover:bg-[#1a262a]"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      active ? "bg-[#c9f27b] text-[#172418]" : "bg-[#1b272a] text-[#8ca398]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.label}</span>
                    <span className="block truncate text-xs text-[#7e958b]">
                      {item.group} · {item.subtitle}
                    </span>
                  </span>
                  {item.badge && (
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        item.badge === "Easy"
                          ? "bg-emerald-950/50 text-emerald-300"
                          : item.badge === "Medium"
                            ? "bg-amber-950/50 text-amber-300"
                            : item.badge === "Hard"
                              ? "bg-rose-950/50 text-rose-300"
                              : "bg-[#263826] text-[#c9f27b]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  <ArrowRight className={`h-3.5 w-3.5 shrink-0 ${active ? "text-[#c9f27b]" : "text-transparent"}`} />
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#243235] bg-[#0e161a] px-4 py-2 text-[11px] text-[#748a82]">
          <span>↑↓ navigate · ↵ open · Esc close</span>
          <span>{DSA_PROBLEM_SUMMARIES.length} DSA problems indexed</span>
        </div>
      </div>
    </div>
  );
}
