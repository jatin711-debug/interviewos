"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, LoaderCircle, Play, Square, Terminal } from "lucide-react";
import { CodeView } from "@/components/CodeView";
import type { PythonLesson } from "@/data/python-course";
import { runPython, whenPythonReady } from "@/lib/browser-python";

type Status = "idle" | "loading" | "running" | "finished" | "error" | "stopped";
const SUBTITLE = { browser: "Runs in your browser", pydantic: "Runs in your browser with Pydantic v2", local: "Run this one on your computer" } as const;

export function PythonLessonExample({ lesson, heading = "See it in action", subtitle }: { lesson: Pick<PythonLesson, "title" | "code" | "output" | "runtime">; heading?: string; subtitle?: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const copyingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { abortRef.current?.abort(); abortRef.current = null; if (copyingRef.current) clearTimeout(copyingRef.current); }, []);

  async function copy() {
    try { await navigator.clipboard.writeText(lesson.code); setCopied(true); setCopyError(false); if (copyingRef.current) clearTimeout(copyingRef.current); copyingRef.current = setTimeout(() => setCopied(false), 1800); }
    catch { setCopyError(true); }
  }
  async function run() {
    const controller = new AbortController();
    abortRef.current = controller;
    const current = () => abortRef.current === controller;
    setStatus("loading"); setOutput(""); setError("");
    try { await whenPythonReady(); }
    catch (reason) { if (current()) { setStatus("error"); setError(reason instanceof Error ? reason.message : "Could not load Python."); } return; }
    if (!current()) return;
    setStatus("running");
    // Pydantic is downloaded inside the run, so it gets longer.
    const result = await runPython(lesson.code, { signal: controller.signal, timeoutMs: lesson.runtime === "pydantic" ? 60_000 : 20_000, onOutput: text => { if (current()) setOutput(previous => previous + text); } });
    if (!current()) return;
    abortRef.current = null;
    setError(result.error ?? "");
    setStatus(result.timedOut ? "stopped" : result.error ? "error" : "finished");
  }
  function stop() { abortRef.current?.abort(); abortRef.current = null; setStatus("stopped"); setError("Stopped."); }

  const running = status === "loading" || status === "running";
  const runnable = lesson.runtime !== "local";
  return <section className="overflow-hidden rounded-2xl border border-line bg-panel" aria-label={heading}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
      <div><h3 className="text-base font-semibold text-ink">{heading}</h3><p className="mt-0.5 text-xs text-faint">{subtitle ?? SUBTITLE[lesson.runtime]}</p></div>
      <div className="flex items-center gap-2">
        <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-2 text-xs font-medium text-body hover:bg-raised">{copied ? <Check className="h-3.5 w-3.5 text-accent"/> : <Copy className="h-3.5 w-3.5"/>}{copied ? "Copied" : "Copy"}</button>
        {runnable && (running
          ? <button key="stop" onClick={stop} className="inline-flex items-center gap-1.5 rounded-lg bg-danger-solid px-3 py-2 text-xs font-semibold text-white"><Square className="h-3.5 w-3.5 fill-current"/>Stop</button>
          : <button key="run" onClick={run} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover"><Play className="h-3.5 w-3.5 fill-current"/>Run</button>)}
      </div>
    </div>
    {copyError && <p role="alert" className="px-5 py-2 text-xs text-warn">Could not copy automatically. Select the code and copy it.</p>}
    <div style={{ height: Math.min(1000, lesson.code.trimEnd().split("\n").length * 21 + 40) }}><CodeView code={lesson.code.trimEnd()} language="python" label={`${lesson.title} example code`}/></div>
    <div className="border-t border-line px-5 py-4">
      <div className="flex items-center justify-between"><p className="flex items-center gap-2 text-xs font-semibold text-subtle"><Terminal className="h-3.5 w-3.5"/>{status === "idle" ? "Expected output" : "Output"}</p>{running && <span className="flex items-center gap-1.5 text-xs text-accent-soft"><LoaderCircle className="h-3.5 w-3.5 animate-spin"/>{status === "loading" ? "Loading Python…" : "Running…"}</span>}</div>
      <div aria-live="polite" className="mt-2 font-mono text-[13px] leading-6">
        <pre className="whitespace-pre-wrap break-words text-ink">{status === "idle" ? lesson.output : output}</pre>
        {error && <pre className={`whitespace-pre-wrap break-words ${status === "stopped" ? "text-warn" : "text-danger"}`}>{error}</pre>}
        {status === "finished" && !output && <p className="font-sans text-faint">The program finished without printing anything.</p>}
      </div>
    </div>
    {!runnable && <p className="border-t border-line bg-tint px-5 py-3 text-xs leading-5 text-subtle">This example uses threads, processes or an event loop, which Python in the browser doesn&apos;t fully support. To try it, copy it into a file such as <code className="text-accent-soft">example.py</code> and run <code className="text-accent-soft">python example.py</code> on your computer.</p>}
  </section>;
}
