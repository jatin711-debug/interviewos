"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Code2, Copy, Play, Square } from "lucide-react";
import { CodeView } from "@/components/CodeView";
import type { HighlightLanguage } from "@/lib/code-highlight";
import { isRemote, REMOTE_SERVICES, runCode, type CodeRun } from "@/lib/run-code";

type RunnableLanguage = "python" | "go" | "rust";
const RUNNABLE: HighlightLanguage[] = ["python", "go", "rust"];
const LANGUAGE_LABEL: Record<HighlightLanguage, string> = { python: "Python", go: "Go", rust: "Rust", sql: "SQL", text: "Text" };
/** Browser Python has no threads, so examples that start them can only be read here. */
const STARTS_THREADS = /threading\.Thread\(|ThreadPoolExecutor|multiprocessing/;

interface Props {
  title: string;
  code: string;
  language?: HighlightLanguage;
  /** Shows a Python / Go switch. */
  onLanguage?: (value: "python" | "go") => void;
  hasGo?: boolean;
  /** Adds a Run button for languages the site can run. */
  runnable?: boolean;
  /** Shown until the reader runs the code. */
  expectedOutput?: string;
  /** Replaces the line under the code that says where it runs. */
  note?: string;
}

/** Read-only code with Copy, and Run where the site can run it. */
export function CodePanel({ title, code, language = "python", onLanguage, hasGo = false, runnable = false, expectedOutput, note }: Props) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<CodeRun | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // A result belongs to the code that produced it.
  useEffect(() => { setResult(null); setRunning(false); return () => { abortRef.current?.abort(); abortRef.current = null; }; }, [code]);
  async function copy() {
    try { await navigator.clipboard.writeText(code); setCopied(true); setCopyFailed(false); setTimeout(() => setCopied(false), 1800); }
    catch { setCopyFailed(true); }
  }
  async function run() {
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true); setResult(null);
    const finished = await runCode(language as RunnableLanguage, code, { signal: controller.signal });
    if (abortRef.current !== controller) return;
    abortRef.current = null;
    setResult(finished); setRunning(false);
  }
  const canRun = runnable && RUNNABLE.includes(language);
  const needsThreads = language === "python" && STARTS_THREADS.test(code);
  return <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-sunken">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
      <h3 className="flex items-center gap-3 text-sm font-semibold text-ink"><Code2 className="h-4 w-4 text-accent" />{title}</h3>
      <div className="flex items-center gap-2">
        {onLanguage && hasGo && <div className="flex rounded-lg bg-panel p-1" role="group" aria-label="Code language">{(["python", "go"] as const).map(item => <button key={item} aria-pressed={language === item} onClick={() => onLanguage(item)} className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${language === item ? "bg-tint-strong text-accent-soft" : "text-subtle hover:text-ink"}`}>{LANGUAGE_LABEL[item]}</button>)}</div>}
        <button onClick={copy} title="Copy code" aria-label="Copy code" className="flex h-8 w-8 items-center justify-center rounded-lg text-subtle transition hover:bg-raised hover:text-ink">{copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}</button>
        {canRun && !needsThreads && (running
          ? <button key="stop" onClick={() => abortRef.current?.abort()} className="inline-flex items-center gap-1.5 rounded-lg bg-danger-solid px-3 py-2 text-xs font-semibold text-white"><Square className="h-3.5 w-3.5 fill-current" /> Stop</button>
          : <button key="run" onClick={run} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover"><Play className="h-3.5 w-3.5 fill-current" /> Run</button>)}
      </div>
    </div>
    {copyFailed && <p role="alert" className="px-5 pt-3 text-xs text-warn">Couldn’t copy automatically. Select the code to copy it.</p>}
    <div style={{ height: Math.min(900, Math.max(100, code.split("\n").length * 21 + 40)) }}><CodeView code={code} language={language} label={`${title} (${LANGUAGE_LABEL[language]})`} /></div>
    {(running || result || expectedOutput) && <div aria-live="polite" className="max-h-[28rem] space-y-2 overflow-auto border-t border-line bg-panel px-5 py-4 font-mono text-[13px] leading-6">
      <p className="font-sans text-xs font-semibold text-subtle">{running || result ? "Output" : "Expected output"}</p>
      {!running && !result && <pre className="whitespace-pre-wrap break-words text-ink">{expectedOutput}</pre>}
      {running && <p className="font-sans text-sm text-faint">{isRemote(language) ? "Compiling and running…" : "Running… (Python downloads on the first run)"}</p>}
      {result?.output && <pre className="whitespace-pre-wrap break-words text-ink">{result.output}</pre>}
      {result?.error && <pre className="whitespace-pre-wrap break-words text-danger">{result.error}</pre>}
      {result && !result.output && !result.error && <p className="font-sans text-sm text-faint">The program finished without printing anything.</p>}
    </div>}
    {(canRun || note) && <p className="border-t border-line px-5 py-3 text-xs text-faint">{note ?? (needsThreads ? `This example starts threads, which browser Python can't do. Copy it to run it on your computer${hasGo ? ", or run the Go version" : ""}.` : isRemote(language) ? `Run sends this example to the official ${REMOTE_SERVICES[language].name}.` : "Runs in your browser.")}</p>}
  </section>;
}
