"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  Terminal,
  RotateCcw,
  AlertTriangle,
  Maximize2,
  Minimize2,
  Square,
  FlaskConical,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
} from "lucide-react";
import type { ProblemProgress } from "@/lib/storage";
import { MonacoEditor } from "@/components/MonacoEditor";
import { apiFetch } from "@/lib/local-api";
import { preloadPython } from "@/lib/browser-python";

const FONT_SIZE_KEY = "interviewos:ui:editor-font-size";
const CONSOLE_HEIGHT_KEY = "interviewos:ui:console-pct";
const DRAFT_DEBOUNCE_MS = 300;

// Quality values follow SM-2: below 3 resets the review interval.
const RATINGS = [
  { label: "Again", quality: 1, hint: "Needed the solution" },
  { label: "Hard", quality: 3, hint: "Got there slowly" },
  { label: "Good", quality: 4, hint: "Some thinking" },
  { label: "Easy", quality: 5, hint: "Fluent" },
] as const;

interface CodeEditorProps {
  /** Changing sessionKey swaps code/output cleanly WITHOUT unmounting & re-initializing Monaco. */
  sessionKey?: string;
  initialCode: string;
  savedCode?: string;
  draftKey?: string;
  runWrapper?: (userCode: string) => string;
  problemId?: string;
  askRating?: boolean;
  onSuccess?: (progress: ProblemProgress) => void;
  onResult?: (passed: boolean) => void;
  onRated?: (progress: ProblemProgress) => void;
  fill?: boolean;
}

export function CodeEditor({
  sessionKey,
  initialCode,
  savedCode,
  draftKey,
  runWrapper,
  problemId,
  askRating = true,
  onSuccess,
  onResult,
  onRated,
  fill = false,
}: CodeEditorProps) {
  const language = "python";
  const [code, setCode] = useState(savedCode ?? initialCode);
  const [consoleTab, setConsoleTab] = useState<"tests" | "custom">("tests");
  const [customSnippet, setCustomSnippet] = useState("# Call Solution() with your own edge case, e.g.:\n# print(Solution())");
  const [customOut, setCustomOut] = useState<{ stdout?: string; stderr?: string; runtimeMs?: number } | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [draftSaved, setDraftSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fontSize, setFontSize] = useState(14);
  const [consolePct, setConsolePct] = useState(34);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const [draggingConsole, setDraggingConsole] = useState(false);
  const [rating, setRating] = useState<"hidden" | "open" | "saving" | "error" | { nextReviewDate: string }>("hidden");
  const [focused, setFocused] = useState(false);

  const shellRef = useRef<HTMLDivElement>(null);
  const runRef = useRef<() => void>(() => {});
  const abortRef = useRef<AbortController | null>(null);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDraftRef = useRef<{ key: string; value: string } | null>(null);

  const [output, setOutput] = useState<{
    success?: boolean;
    runtimeMs?: number;
    stdout?: string;
    stderr?: string;
    testResults?: any;
    error?: string;
  } | null>(null);

  // Restore editor preferences & preload Pyodide Web Worker for snappy first Run.
  useEffect(() => {
    preloadPython();
    try {
      const savedSize = Number(localStorage.getItem(FONT_SIZE_KEY));
      if (Number.isFinite(savedSize) && savedSize >= 12 && savedSize <= 20) setFontSize(savedSize);
      const savedPct = Number(localStorage.getItem(CONSOLE_HEIGHT_KEY));
      if (Number.isFinite(savedPct) && savedPct >= 18 && savedPct <= 60) setConsolePct(savedPct);
    } catch {
      /* ignore */
    }
  }, []);

  const editorOptions = useMemo(
    () => ({
      minimap: { enabled: false },
      fontSize,
      lineHeight: Math.round(fontSize * 1.52),
      fontFamily: "var(--font-mono), JetBrains Mono, Fira Code, monospace",
      lineNumbers: "on" as const,
      scrollBeyondLastLine: false,
      automaticLayout: true,
      tabSize: 4,
      bracketPairColorization: { enabled: true },
      padding: { top: 14, bottom: 14 },
    }),
    [fontSize],
  );

  const adjustFontSize = (delta: number) => {
    setFontSize((prev) => {
      const next = Math.min(20, Math.max(12, prev + delta));
      try {
        localStorage.setItem(FONT_SIZE_KEY, String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const flushDraft = () => {
    if (draftTimerRef.current) {
      clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
    if (pendingDraftRef.current) {
      const { key, value } = pendingDraftRef.current;
      pendingDraftRef.current = null;
      try {
        localStorage.setItem(key, value);
        setDraftSaved(true);
      } catch {
        setSaveError("Your browser could not save this draft.");
      }
    }
  };

  // Swap content when problem or mode changes without destroying Monaco.
  const activeSession = sessionKey ?? draftKey ?? problemId ?? "";
  useEffect(() => {
    flushDraft();
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setOutput(null);
    setCustomOut(null);
    setSaveError("");
    setDraftSaved(false);
    setConfirmReset(false);
    setRating("hidden");
    let nextCode = savedCode ?? initialCode;
    if (draftKey) {
      try {
        nextCode = localStorage.getItem(draftKey) ?? savedCode ?? initialCode;
      } catch {
        nextCode = savedCode ?? initialCode;
      }
    }
    setCode(nextCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSession, draftKey]);

  useEffect(() => () => {
    flushDraft();
    abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), 4500);
    return () => clearTimeout(t);
  }, [confirmReset]);

  const updateCode = (value: string) => {
    setCode(value);
    setDraftSaved(false);
    if (draftKey) {
      pendingDraftRef.current = { key: draftKey, value };
      if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
      draftTimerRef.current = setTimeout(flushDraft, DRAFT_DEBOUNCE_MS);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
  };

  const handleRun = async () => {
    flushDraft();
    if (consoleCollapsed) setConsoleCollapsed(false);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);
    setSaveError("");

    if (consoleTab === "custom") {
      setCustomOut(null);
      try {
        const combined = `${code}\n\n# --- Custom test ---\n${customSnippet}\n`;
        const res = await apiFetch("/api/execute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language, code: combined }),
          signal: controller.signal,
        });
        const data = await res.json();
        setCustomOut({ stdout: data.stdout, stderr: data.stderr || data.error, runtimeMs: data.runtimeMs });
      } catch (err: any) {
        if (err?.name === "AbortError") setCustomOut({ stderr: "Execution stopped." });
        else setCustomOut({ stderr: `Execution failed: ${err?.message || err}` });
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setIsRunning(false);
      }
      return;
    }

    setOutput(null);
    setRating("hidden");
    let passed = false;

    try {
      const codeToExecute = runWrapper ? runWrapper(code) : code;
      const res = await apiFetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          code,
          testWrapper: codeToExecute,
        }),
        signal: controller.signal,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Execution failed");
      setOutput(data);
      passed = data.success && data.testResults?.allPassed === true;

      if (passed && problemId) {
        const saved: ProblemProgress = {
          solved: true,
          userCode: code,
          language,
          solvedAt: new Date().toISOString(),
        };
        try {
          const response = await apiFetch("/api/state", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ progress: { [problemId]: saved } }),
          });
          if (!response.ok) throw new Error("Unable to save progress");
          const result = await response.json();
          onSuccess?.(result.state?.progress?.[problemId] ?? saved);
          if (askRating) setRating("open");
        } catch {
          setSaveError("Your solution passed, but progress could not be saved.");
        }
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setOutput({ success: false, error: "Execution stopped." });
      } else {
        setOutput({ success: false, error: `Execution failed: ${err.message}` });
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setIsRunning(false);
      onResult?.(passed);
    }
  };

  const rate = async (quality: number) => {
    if (!problemId) return;
    setRating("saving");
    try {
      const response = await apiFetch("/api/dsa/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemId, quality }),
      });
      const data = await response.json();
      if (!response.ok || !data.progress) throw new Error(data.error || "Unable to schedule review");
      setRating({ nextReviewDate: data.progress.review.nextReviewDate });
      onRated?.(data.progress);
    } catch {
      setRating("error");
    }
  };

  useEffect(() => {
    if (!focused) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFocused(false);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [focused]);

  const performReset = () => {
    updateCode(initialCode);
    setOutput(null);
    setRating("hidden");
    setConfirmReset(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  // Vertical drag handle between editor and console
  const onConsoleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingConsole(true);
    if (consoleCollapsed) setConsoleCollapsed(false);
  };

  const onConsoleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingConsole || !shellRef.current) return;
    const rect = shellRef.current.getBoundingClientRect();
    if (rect.height <= 0) return;
    const pct = Math.min(60, Math.max(18, ((rect.bottom - e.clientY) / rect.height) * 100));
    setConsolePct(pct);
  };

  const onConsoleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingConsole) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDraggingConsole(false);
    try {
      localStorage.setItem(CONSOLE_HEIGHT_KEY, String(Math.round(consolePct)));
    } catch {
      /* ignore */
    }
  };

  runRef.current = () => {
    if (!isRunning) void handleRun();
  };
  const fills = fill || focused;
  const passedCount = output?.testResults?.results?.filter((r: any) => r.passed).length ?? 0;
  const totalCount = output?.testResults?.results?.length ?? 0;

  const workspace = (
    <div
      ref={shellRef}
      role={focused ? "dialog" : undefined}
      aria-modal={focused || undefined}
      aria-label={focused ? "Code workspace" : undefined}
      className={`flex flex-col overflow-hidden rounded-2xl border border-[#29363c] bg-[#0d1419] shadow-2xl shadow-black/35 ${
        focused ? "fixed inset-2 z-50 sm:inset-4" : fills ? "h-full" : ""
      } ${draggingConsole ? "select-none" : ""}`}
    >
      {/* Editor Header Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#253238] bg-[#141e23] px-3.5 py-2">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3a4d4c]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#4b6059]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#c9f27b]/80" />
          </div>
          <span className="rounded-md border border-[#2b3b3b] bg-[#0f171c] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#c5d7ce]">
            Python 3
          </span>
          {draftSaved && (
            <span className="hidden items-center gap-1 text-[11px] text-[#7e988c] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8dc95c]" /> Saved
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Font size stepper */}
          <div className="hidden items-center rounded-lg border border-[#2a393b] bg-[#0f171c] sm:inline-flex">
            <button
              onClick={() => adjustFontSize(-1)}
              disabled={fontSize <= 12}
              title="Decrease editor font size"
              aria-label="Decrease editor font size"
              className="px-1.5 py-1 text-[#8ea49a] transition hover:text-white disabled:opacity-30"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="px-1 font-mono text-[10px] tabular-nums text-[#9eb3aa]">{fontSize}px</span>
            <button
              onClick={() => adjustFontSize(1)}
              disabled={fontSize >= 20}
              title="Increase editor font size"
              aria-label="Increase editor font size"
              className="px-1.5 py-1 text-[#8ea49a] transition hover:text-white disabled:opacity-30"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <button
            onClick={handleCopy}
            title="Copy code"
            className="flex items-center gap-1 rounded-lg border border-[#2a393b] bg-[#0f171c] px-2 py-1.5 text-xs text-[#9fb3aa] transition hover:border-[#4c6258] hover:text-white"
          >
            {copied ? <Check className="h-3 w-3 text-[#c9f27b]" /> : <Copy className="h-3 w-3" />}
            <span className="hidden md:inline">{copied ? "Copied" : "Copy"}</span>
          </button>

          {confirmReset ? (
            <div className="inline-flex items-center gap-1 rounded-lg border border-amber-700/60 bg-amber-950/40 px-2 py-1 text-[11px]">
              <span className="text-amber-200">Reset code?</span>
              <button
                onClick={performReset}
                className="rounded bg-amber-400/20 px-1.5 py-0.5 font-semibold text-amber-200 hover:bg-amber-400/35"
              >
                Yes
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="rounded px-1.5 py-0.5 text-[#a9bdb4] hover:text-white"
              >
                No
              </button>
            </div>
          ) : (
            <button
              onClick={() => (code === initialCode ? performReset() : setConfirmReset(true))}
              title="Reset to starter code"
              className="flex items-center gap-1 rounded-lg border border-[#2a393b] bg-[#0f171c] px-2 py-1.5 text-xs text-[#9fb3aa] transition hover:border-[#4c6258] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden md:inline">Reset</span>
            </button>
          )}

          <button
            onClick={() => setFocused((value) => !value)}
            aria-pressed={focused}
            title={focused ? "Exit focus mode (Esc)" : "Expand editor fullscreen"}
            className="flex items-center gap-1 rounded-lg border border-[#2a393b] bg-[#0f171c] px-2 py-1.5 text-xs text-[#9fb3aa] transition hover:border-[#4c6258] hover:text-white"
          >
            {focused ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            <span className="hidden sm:inline">{focused ? "Exit" : "Focus"}</span>
          </button>

          {isRunning ? (
            <button
              onClick={handleStop}
              className="flex items-center gap-1.5 rounded-lg border border-rose-700/60 bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-900/60"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </button>
          ) : (
            <button
              onClick={handleRun}
              title="Run (Ctrl/Cmd+Enter)"
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#c9f27b] px-3 py-1.5 text-xs font-semibold text-[#172418] shadow-sm shadow-[#c9f27b]/15 transition hover:bg-[#dcffa1] active:scale-[0.98]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{consoleTab === "custom" ? "Run Scratch" : "Run"}</span>
              <kbd className="hidden rounded bg-[#172418]/15 px-1 py-0.5 font-mono text-[10px] font-bold text-[#172418]/80 sm:inline">
                ⌘↵
              </kbd>
            </button>
          )}
        </div>
      </div>

      {/* Monaco Code Editor Area */}
      <div className={`w-full ${fills ? "min-h-[200px] flex-1" : "h-[500px]"}`}>
        <MonacoEditor
          eager
          height="100%"
          language={language}
          value={code}
          onChange={(val) => updateCode(val || "")}
          onMount={(editor, monaco) => {
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current());
          }}
          loading={<div className="p-5 font-mono text-xs text-[#7c9289]">Loading editor…</div>}
          options={editorOptions}
        />
      </div>

      {/* Draggable Editor / Console Divider */}
      {fills && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize console height"
          title="Drag to resize console · Double-click to reset"
          onPointerDown={onConsoleDragStart}
          onPointerMove={onConsoleDragMove}
          onPointerUp={onConsoleDragEnd}
          onPointerCancel={onConsoleDragEnd}
          onDoubleClick={() => setConsolePct(34)}
          className="group flex h-2 shrink-0 cursor-row-resize items-center justify-center border-t border-[#223035] bg-[#10181d] transition hover:bg-[#192629]"
        >
          <span
            className={`h-0.5 w-12 rounded-full transition ${
              draggingConsole ? "w-20 bg-[#c9f27b]" : "bg-[#2f4245] group-hover:bg-[#7ea65f]"
            }`}
          />
        </div>
      )}

      {/* Execution Results Console */}
      <div
        style={fills && !consoleCollapsed ? { height: `${consolePct}%` } : undefined}
        className={`flex flex-col border-t border-[#223035] bg-[#0a1014] font-mono text-xs ${
          fills
            ? consoleCollapsed
              ? "shrink-0"
              : "min-h-[140px] shrink-0"
            : consoleCollapsed
              ? "shrink-0"
              : "min-h-[170px] flex-1"
        }`}
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1b272c] bg-[#0f171c] px-3.5 py-2 text-[#8ca299]">
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setConsoleTab("tests");
                if (consoleCollapsed) setConsoleCollapsed(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-sans text-xs font-semibold transition ${
                consoleTab === "tests"
                  ? "bg-[#223426] text-[#d7f5b1]"
                  : "text-[#7d938a] hover:text-white"
              }`}
            >
              <Terminal className="h-3.5 w-3.5" /> Test Cases
              {totalCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    output?.testResults?.allPassed
                      ? "bg-[#c9f27b]/20 text-[#c9f27b]"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {passedCount}/{totalCount}
                </span>
              )}
            </button>
            <button
              onClick={() => {
                setConsoleTab("custom");
                if (consoleCollapsed) setConsoleCollapsed(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-sans text-xs font-semibold transition ${
                consoleTab === "custom"
                  ? "bg-[#223426] text-[#d7f5b1]"
                  : "text-[#7d938a] hover:text-white"
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5" /> Custom Scratch
            </button>
          </div>
          <div className="flex items-center gap-2">
            {(consoleTab === "tests" ? output?.runtimeMs : customOut?.runtimeMs) !== undefined && (
              <div className="flex items-center gap-1 tabular-nums text-[#8da398]">
                <Clock className="h-3 w-3" />
                <span>{consoleTab === "tests" ? output?.runtimeMs : customOut?.runtimeMs} ms</span>
              </div>
            )}
            <button
              onClick={() => setConsoleCollapsed((v) => !v)}
              aria-label={consoleCollapsed ? "Expand console" : "Collapse console"}
              title={consoleCollapsed ? "Expand console" : "Collapse console"}
              className="rounded-md p-1 text-[#7d938a] transition hover:bg-[#1a262b] hover:text-white"
            >
              {consoleCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {!consoleCollapsed && (
          <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
            {consoleTab === "custom" ? (
              <div className="space-y-2.5">
                <textarea
                  value={customSnippet}
                  onChange={(e) => setCustomSnippet(e.target.value)}
                  rows={3}
                  spellCheck={false}
                  className="w-full resize-y rounded-lg border border-[#263638] bg-[#10181d] p-2.5 font-mono text-xs text-[#dcebe2] outline-none focus:border-[#94b767]"
                  placeholder="print(Solution().twoSum([3, 3], 6))"
                />
                {isRunning && (
                  <div className="flex items-center gap-2 py-1 text-[#c9f27b]">
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#c9f27b] border-t-transparent" />
                    <span>Running in browser Python…</span>
                  </div>
                )}
                {customOut?.stdout && (
                  <pre className="whitespace-pre-wrap rounded-lg border border-[#243432] bg-[#111b1f] p-2.5 text-[#d7e8de]">
                    {customOut.stdout}
                  </pre>
                )}
                {customOut?.stderr && (
                  <pre className="whitespace-pre-wrap rounded-lg border border-rose-900/60 bg-rose-950/30 p-2.5 text-rose-200">
                    {customOut.stderr}
                  </pre>
                )}
              </div>
            ) : (
              <>
                {!output && !isRunning && (
                  <div className="py-2 font-sans text-xs text-[#738a81]">
                    Write your solution, then press{" "}
                    <kbd className="rounded border border-[#2a393c] bg-[#131e24] px-1.5 py-0.5 font-mono text-[10px] text-[#a6bbb2]">
                      Ctrl/Cmd+Enter
                    </kbd>{" "}
                    to run tests.{draftKey ? " Drafts auto-save locally." : ""}
                  </div>
                )}

                {isRunning && (
                  <div className="flex items-center gap-2 py-3 text-[#c9f27b]">
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#c9f27b] border-t-transparent" />
                    <span>Running test cases in browser Python…</span>
                  </div>
                )}

                {saveError && (
                  <div role="alert" className="mb-3 font-sans text-amber-300">
                    {saveError}
                  </div>
                )}

                {rating !== "hidden" && (
                  <div className="mb-3 rounded-xl border border-[#3d563c] bg-[#16241b] p-3 font-sans animate-fadeIn">
                    {typeof rating === "object" ? (
                      <p className="text-xs text-[#d6f5b0]">
                        Scheduled. Re-solve from scratch on{" "}
                        <span className="font-semibold">
                          {new Date(rating.nextReviewDate).toLocaleDateString("en-CA", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        .
                      </p>
                    ) : (
                      <>
                        <p className="text-xs font-semibold text-[#d7f5b1]">How did that feel?</p>
                        <p className="mt-0.5 text-[11px] text-[#92a89c]">
                          Your rating schedules when this problem comes back in your spaced review queue.
                        </p>
                        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                          {RATINGS.map((option) => (
                            <button
                              key={option.label}
                              onClick={() => rate(option.quality)}
                              disabled={rating === "saving"}
                              className="rounded-lg border border-[#354c3b] bg-[#101a16] px-2.5 py-1.5 text-left transition hover:border-[#c9f27b] disabled:opacity-50"
                            >
                              <span className="block text-xs font-semibold text-[#eef6ef]">{option.label}</span>
                              <span className="block text-[10px] text-[#8ba297]">{option.hint}</span>
                            </button>
                          ))}
                        </div>
                        {rating === "error" && (
                          <p role="alert" className="mt-2 text-[11px] text-amber-300">
                            Could not schedule the review. Try again.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )}

                {output && (
                  <div className="space-y-3 animate-fadeIn">
                    {output.testResults?.results && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 font-sans font-semibold">
                          {output.testResults.allPassed ? (
                            <span className="flex items-center gap-1.5 text-[#c9f27b]">
                              <CheckCircle2 className="h-4 w-4" />
                              All {output.testResults.results.length} Test Cases Passed
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5 text-rose-400">
                              <XCircle className="h-4 w-4" />
                              {passedCount} of {output.testResults.results.length} Test Cases Passed
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2 pt-1">
                          {output.testResults.results.map((res: any, idx: number) => (
                            <div
                              key={idx}
                              className={`rounded-lg border p-2.5 text-xs ${
                                res.passed
                                  ? "border-emerald-800/45 bg-emerald-950/20 text-emerald-200"
                                  : "border-rose-800/60 bg-rose-950/25 text-rose-200"
                              }`}
                            >
                              <div className="flex items-center justify-between font-semibold">
                                <span>Case {res.testCase}</span>
                                <span className="text-[11px]">{res.passed ? "PASSED" : "FAILED"}</span>
                              </div>
                              {res.error && (
                                <div className="mt-1 font-mono text-[11px] text-rose-300">
                                  Runtime Error: {res.error}
                                </div>
                              )}
                              {!res.passed && res.expected !== undefined && (
                                <div className="mt-1.5 grid grid-cols-1 gap-1.5 text-[11px] text-[#c7d5ce] sm:grid-cols-2">
                                  <div className="rounded bg-[#0d1419]/80 px-2 py-1">
                                    <span className="text-[#7e958b]">Expected: </span>
                                    <span className="font-mono text-[#c9f27b]">{JSON.stringify(res.expected)}</span>
                                  </div>
                                  <div className="rounded bg-[#0d1419]/80 px-2 py-1">
                                    <span className="text-[#7e958b]">Actual: </span>
                                    <span className="font-mono text-rose-300">{JSON.stringify(res.actual)}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {output.error && (
                      <div className="flex items-start gap-2 rounded-lg border border-rose-800/70 bg-rose-950/30 p-3 text-rose-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                        <div className="min-w-0 flex-1">
                          <div className="font-sans font-semibold">{output.error}</div>
                          {output.stderr && (
                            <pre className="mt-2 whitespace-pre-wrap text-[11px] text-rose-200">{output.stderr}</pre>
                          )}
                        </div>
                      </div>
                    )}

                    {!output.success && !output.error && output.stderr && (
                      <pre className="whitespace-pre-wrap rounded-lg bg-rose-950/30 p-3 text-rose-200">{output.stderr}</pre>
                    )}

                    {output.stdout && !output.testResults && (
                      <div>
                        <div className="mb-1 text-[11px] text-[#7f968b]">Standard Output:</div>
                        <pre className="whitespace-pre-wrap rounded-lg bg-[#111b1f] p-2.5 text-[#d7e8de]">{output.stdout}</pre>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (!focused) return workspace;
  return (
    <>
      <div
        className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#344842] bg-[#0d1419] p-6 text-center text-sm text-[#899e94] ${
          fills ? "h-full" : "h-[540px]"
        }`}
      >
        <Maximize2 className="h-5 w-5 text-[#6f857c]" />
        Editing in focus mode. Press Esc to return.
      </div>
      {createPortal(
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm"
            onClick={() => setFocused(false)}
          />
          {workspace}
        </>,
        document.body,
      )}
    </>
  );
}
