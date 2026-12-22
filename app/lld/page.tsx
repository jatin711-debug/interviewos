"use client";

import { useEffect, useRef, useState } from "react";
import { CodeView } from "@/components/CodeView";
import { ArrowDownRight, ArrowRight, Boxes, Check, ChevronDown, Code2, Copy, GitBranch, Layers3, Lightbulb, Play, ShieldCheck, Square, Zap } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { CLASSIC_OOP_PROBLEMS, CONCURRENCY_PROBLEMS, DESIGN_PATTERNS, SOLID_PRINCIPLES, type DesignPattern, type LLDPrinciple, type LLDProblem } from "@/data/lld";
import { MermaidViewer } from "@/components/MermaidViewer";
import { isRemote, REMOTE_SERVICES, runCode, type CodeRun } from "@/lib/run-code";


type Section = "patterns" | "classic" | "concurrency" | "solid";
type CodeLanguage = "python" | "go";
const sections: { id: Section; name: string; description: string; icon: typeof Boxes; count: number }[] = [
  { id: "patterns", name: "Design patterns", description: "Reusable solutions", icon: Boxes, count: DESIGN_PATTERNS.length },
  { id: "classic", name: "OOP systems", description: "Model real problems", icon: Layers3, count: CLASSIC_OOP_PROBLEMS.length },
  { id: "concurrency", name: "Concurrency", description: "Design for scale", icon: Zap, count: CONCURRENCY_PROBLEMS.length },
  { id: "solid", name: "SOLID principles", description: "Design foundations", icon: ShieldCheck, count: SOLID_PRINCIPLES.length },
];

const LANGUAGE_LABEL: Record<CodeLanguage, string> = { python: "Python", go: "Go" };
/** Browser Python has no threads, so examples that start them can only be read here. */
const STARTS_THREADS = /threading\.Thread\(|ThreadPoolExecutor|multiprocessing/;

function CodePanel({ title, code, language = "python", onLanguage, hasGo = false, runnable = false }: { title: string; code: string; language?: CodeLanguage; onLanguage?: (value: CodeLanguage) => void; hasGo?: boolean; runnable?: boolean }) {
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
    const finished = await runCode(language, code, { signal: controller.signal });
    if (abortRef.current !== controller) return;
    abortRef.current = null;
    setResult(finished); setRunning(false);
  }
  const needsThreads = language === "python" && STARTS_THREADS.test(code);
  return <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-sunken">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
      <h3 className="flex items-center gap-3 text-sm font-semibold text-ink"><Code2 className="h-4 w-4 text-accent" />{title}</h3>
      <div className="flex items-center gap-2">
        {onLanguage && hasGo && <div className="flex rounded-lg bg-panel p-1" role="group" aria-label="Code language">{(["python", "go"] as const).map(item => <button key={item} aria-pressed={language === item} onClick={() => onLanguage(item)} className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${language === item ? "bg-tint-strong text-accent-soft" : "text-subtle hover:text-ink"}`}>{LANGUAGE_LABEL[item]}</button>)}</div>}
        <button onClick={copy} title="Copy code" aria-label="Copy code" className="flex h-8 w-8 items-center justify-center rounded-lg text-subtle transition hover:bg-raised hover:text-ink">{copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}</button>
        {runnable && !needsThreads && (running
          ? <button key="stop" onClick={() => abortRef.current?.abort()} className="inline-flex items-center gap-1.5 rounded-lg bg-danger-solid px-3 py-2 text-xs font-semibold text-ink"><Square className="h-3.5 w-3.5 fill-current" /> Stop</button>
          : <button key="run" onClick={run} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover"><Play className="h-3.5 w-3.5 fill-current" /> Run</button>)}
      </div>
    </div>
    {copyFailed && <p role="alert" className="px-5 pt-3 text-xs text-warn">Couldn’t copy automatically. Select the code to copy it.</p>}
    <div style={{ height: Math.min(620, Math.max(200, code.split("\n").length * 21 + 40)) }}><CodeView code={code} language={language} label={`${title} (${LANGUAGE_LABEL[language]})`} /></div>
    {(running || result) && <div aria-live="polite" className="max-h-72 space-y-2 overflow-auto border-t border-line bg-panel px-5 py-4 font-mono text-[13px] leading-6">
      <p className="font-sans text-xs font-semibold text-subtle">Output</p>
      {running && <p className="font-sans text-sm text-faint">{isRemote(language) ? "Compiling and running…" : "Running… (Python downloads on the first run)"}</p>}
      {result?.output && <pre className="whitespace-pre-wrap break-words text-ink">{result.output}</pre>}
      {result?.error && <pre className="whitespace-pre-wrap break-words text-danger">{result.error}</pre>}
      {result && !result.output && !result.error && <p className="font-sans text-sm text-faint">The program finished without printing anything.</p>}
    </div>}
    {runnable && <p className="border-t border-line px-5 py-3 text-xs text-faint">{needsThreads ? "This example starts threads, which browser Python can't do. Copy it to run it on your computer, or run the Go version." : isRemote(language) ? `Run sends this example to the official ${REMOTE_SERVICES[language].name}.` : "Runs in your browser."}</p>}
  </section>;
}

function List({ items }: { items: string[] }) {
  return <ul className="space-y-3">{items.map((item, index) => <li key={index} className="flex gap-3 text-[13px] leading-6 text-body"><span className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" /><span>{item}</span></li>)}</ul>;
}

function Diagram({ chart, itemId }: { chart: string; itemId: string }) {
  return <details key={itemId} className="group overflow-hidden rounded-2xl border border-line bg-sunken"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 marker:content-none"><span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-tint-strong text-accent"><GitBranch className="h-4 w-4" /></span><span><span className="block text-sm font-semibold text-ink">Architecture diagram</span><span className="mt-0.5 block text-xs text-faint">Explore the structure visually</span></span></span><ChevronDown className="h-4 w-4 text-faint transition group-open:rotate-180" /></summary><div className="border-t border-line p-4"><MermaidViewer chart={chart} /></div></details>;
}

export default function LLDPage() {
  const [section, setSection] = useState<Section>("patterns");
  const [pattern, setPattern] = useState<DesignPattern>(DESIGN_PATTERNS[0]);
  const [classic, setClassic] = useState<LLDProblem>(CLASSIC_OOP_PROBLEMS[0]);
  const [concurrency, setConcurrency] = useState<LLDProblem>(CONCURRENCY_PROBLEMS[0]);
  const [principle, setPrinciple] = useState<LLDPrinciple>(SOLID_PRINCIPLES[0]);
  const [language, setLanguage] = useState<CodeLanguage>("python");
  const currentSection = sections.find(item => item.id === section)!;
  const problem = section === "classic" ? classic : concurrency;
  const selectedId = section === "patterns" ? pattern.id : section === "solid" ? principle.id : problem.id;
  const currentIndex = section === "patterns" ? DESIGN_PATTERNS.findIndex(p => p.id === selectedId) : section === "solid" ? SOLID_PRINCIPLES.findIndex(p => p.id === selectedId) : (section === "classic" ? CLASSIC_OOP_PROBLEMS : CONCURRENCY_PROBLEMS).findIndex(p => p.id === selectedId);
  const hasGo = section === "patterns" || (section !== "solid" && !!problem.goCode);
  const effectiveLanguage: CodeLanguage = language === "go" && hasGo ? "go" : "python";
  const selectSection = (next: Section) => { setSection(next); };

  const topicItems = section === "patterns" ? DESIGN_PATTERNS.map(p => ({ id: p.id, name: p.name, meta: p.type, choose: () => setPattern(p) })) : section === "solid" ? SOLID_PRINCIPLES.map(p => ({ id: p.id, name: p.name, meta: p.acronym, choose: () => setPrinciple(p) })) : (section === "classic" ? CLASSIC_OOP_PROBLEMS : CONCURRENCY_PROBLEMS).map(p => ({ id: p.id, name: p.title, meta: p.difficulty, choose: () => section === "classic" ? setClassic(p) : setConcurrency(p) }));

  return <div className="mx-auto max-w-[1700px] px-4 pb-12 pt-6 sm:px-7 lg:px-10 lg:pt-9">
    <div className="mb-6"><PageHeader title="Low-level design" description="Turn a problem into clear, maintainable classes. Each topic has a diagram, talking points and working code in Python and Go."/></div>
    <div className="mb-7 grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Learning sections">{sections.map(item => { const Icon = item.icon; const active = section === item.id; return <button key={item.id} onClick={() => selectSection(item.id)} aria-pressed={active} className={`flex min-h-[60px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition sm:min-h-[76px] sm:gap-3 sm:px-4 sm:py-3 ${active ? "border-line-accent bg-tint-strong" : "border-line bg-panel hover:border-line-strong"}`}><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? "bg-accent text-accent-ink" : "bg-raised text-faint"}`}><Icon className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className={`block text-[13px] font-semibold ${active ? "text-ink" : "text-body"}`}>{item.name}</span><span className="mt-0.5 hidden text-xs text-faint sm:block">{item.description}</span></span><span className={`hidden text-xs sm:block ${active ? "text-accent-soft" : "text-faint"}`}>{String(item.count).padStart(2, "0")}</span></button>})}</div>
    <div className="grid items-start gap-5 xl:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="min-w-0 rounded-2xl border border-line bg-sunken p-3" aria-label={`${currentSection.name} topics`}><div className="flex items-center justify-between px-3 pb-3 pt-2"><div><p className="text-xs font-bold tracking-[0.14em] text-faint">EXPLORE</p><h2 className="mt-1 text-sm font-semibold text-ink">{currentSection.name}</h2></div><span className="rounded-md bg-raised px-2 py-1 text-xs text-body">{topicItems.length}</span></div><div className="flex gap-1 overflow-x-auto border-t border-line pt-3 xl:block xl:max-h-[650px] xl:space-y-1 xl:overflow-y-auto">{topicItems.map((item, index) => <button key={item.id} onClick={() => { item.choose(); }} aria-pressed={selectedId === item.id} className={`flex min-w-[190px] items-start gap-2.5 rounded-lg px-3 py-3 text-left transition xl:w-full xl:min-w-0 ${selectedId === item.id ? "bg-tint-strong text-ink" : "text-subtle hover:bg-raised hover:text-ink"}`}><span className={`mt-0.5 font-mono text-xs ${selectedId === item.id ? "text-accent-soft" : "text-faint"}`}>{String(index + 1).padStart(2,"0")}</span><span className="min-w-0 flex-1"><span className="block text-[13px] font-medium leading-5">{item.name}</span><span className="mt-0.5 block text-xs text-faint">{item.meta}</span></span>{selectedId === item.id && <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-accent-soft" />}</button>)}</div></aside>
      <main className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 text-xs text-faint"><span>{currentSection.name}</span><span className="text-faint">/</span><span className="text-body">{String(currentIndex + 1).padStart(2, "0")} of {String(topicItems.length).padStart(2, "0")}</span></div></div>
        {section === "solid" ? <div className="space-y-5"><section className="rounded-2xl border border-line bg-panel p-6 sm:p-7"><span className="inline-flex rounded-md bg-tint-strong px-2.5 py-1 text-xs font-bold tracking-wide text-accent">{principle.acronym}</span><h2 className="mt-4 text-2xl font-semibold tracking-[-0.035em] text-ink">{principle.name}</h2><p className="mt-3 max-w-3xl text-sm leading-7 text-body">{principle.summary}</p><div className="mt-6 border-t border-line pt-5"><h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-subtle">Why it matters</h3><p className="mt-2 text-sm leading-6 text-subtle">{principle.whyItMatters}</p></div></section><div className="grid gap-5 lg:grid-cols-2"><CodePanel title="Before · the anti-pattern" code={principle.badCode} /><CodePanel title="After · the refactor" code={principle.goodCode} /></div><section className="rounded-2xl border border-line bg-tint p-5"><h3 className="flex items-center gap-2 text-sm font-semibold text-body"><Lightbulb className="h-4 w-4" /> Design takeaway</h3><p className="mt-2 text-sm leading-6 text-subtle">{principle.explanation}</p></section></div> : <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"><div className="min-w-0 space-y-5"><section className="rounded-2xl border border-line bg-panel p-6 sm:p-7"><div className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-2 rounded-md bg-tint-strong px-2.5 py-1.5 text-xs font-semibold text-accent-soft"><span className="h-1.5 w-1.5 rounded-full bg-accent" />{section === "patterns" ? `${pattern.type} pattern` : problem.category}</span>{section !== "patterns" && <span className="text-xs text-faint">{problem.difficulty}</span>}</div><h2 className="mt-5 text-2xl font-semibold tracking-[-0.035em] text-ink">{section === "patterns" ? pattern.name : problem.title}</h2><p className="mt-3 text-sm leading-7 text-body">{section === "patterns" ? pattern.summary : problem.summary}</p>
          {section === "patterns" ? <div className="mt-7 border-t border-line pt-5"><h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-subtle"><ArrowDownRight className="h-4 w-4 text-accent" /> Where you&apos;ll use it</h3><p className="mt-3 text-[13px] leading-6 text-body">{pattern.realWorldUseCase}</p></div> : <><div className="mt-6 flex flex-wrap gap-2">{problem.designPatternsUsed.map(tag => <span key={tag} className="rounded-md bg-tint-strong px-2.5 py-1 text-xs font-medium text-body">{tag}</span>)}</div><div className="mt-6 space-y-5 border-t border-line pt-5"><div><h3 className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-subtle">Functional requirements</h3><List items={problem.requirements.functional} /></div><div><h3 className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-subtle">System considerations</h3><List items={problem.requirements.nonFunctional} /></div></div></>}
          </section><section className="rounded-2xl border border-line bg-tint p-5 sm:p-6"><h3 className="flex items-center gap-2 text-sm font-semibold text-ink"><Lightbulb className="h-4 w-4 text-accent" /> Interview talking points</h3><p className="mb-4 mt-1.5 text-xs text-faint">Ideas worth explaining out loud.</p><List items={section === "patterns" ? pattern.interviewTips : problem.keyInterviewTakeaways} /></section><Diagram chart={section === "patterns" ? pattern.mermaidDiagram : problem.mermaidDiagram} itemId={selectedId} /></div><CodePanel runnable title="Working implementation" code={section === "patterns" ? (effectiveLanguage === "go" ? pattern.goCode : pattern.pythonCode) : (effectiveLanguage === "go" ? problem.goCode! : problem.pythonCode)} language={effectiveLanguage} onLanguage={setLanguage} hasGo={hasGo} /></div>}
      </main>
    </div>
  </div>;
}
