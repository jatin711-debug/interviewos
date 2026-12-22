"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, Code2, Globe, LoaderCircle, Play, RotateCcw, Square, Terminal, Trash2, Wifi, XCircle } from "lucide-react";
import { MonacoEditor } from "@/components/MonacoEditor";
import { PageHeader, primaryButton, Tabs } from "@/components/PageHeader";
import { PLAYGROUND_LANGUAGES, isPlaygroundLanguage, languageDraftKey, languageInputKey, type PlaygroundLanguage } from "@/data/playground";
import { whenPythonReady } from "@/lib/browser-python";
import { isRemote, REMOTE_SERVICES, runCode, type CodeRun } from "@/lib/run-code";

const EDITOR_OPTIONS = { minimap: { enabled: false }, fontSize: 14, fontFamily: "JetBrains Mono, Fira Code, monospace", lineNumbers: "on", scrollBeyondLastLine: false, automaticLayout: true, tabSize: 4, wordWrap: "on", padding: { top: 16, bottom: 16 } } as const;
const LANGUAGES = (Object.keys(PLAYGROUND_LANGUAGES) as PlaygroundLanguage[]).map(id => ({ id, label: PLAYGROUND_LANGUAGES[id].label }));
const card = "overflow-hidden rounded-xl border border-line bg-panel";

type PythonState = "loading" | "ready" | "failed";

export default function PlaygroundPage() {
  const [language, setLanguage] = useState<PlaygroundLanguage>("python");
  const [code, setCode] = useState(PLAYGROUND_LANGUAGES.python.examples[0].code);
  const [input, setInput] = useState("");
  const [python, setPython] = useState<PythonState>("loading");
  const [pythonError, setPythonError] = useState("");
  const [running, setRunning] = useState(false);
  const [liveOutput, setLiveOutput] = useState("");
  const [result, setResult] = useState<CodeRun | null>(null);
  const [draftError, setDraftError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const runRef = useRef<() => void>(() => {});

  const info = PLAYGROUND_LANGUAGES[language];
  const service = isRemote(language) ? REMOTE_SERVICES[language] : null;
  const ready = !running && (language !== "python" || python === "ready");

  const loadPython = useCallback(() => {
    setPython("loading");
    whenPythonReady().then(() => setPython("ready"), error => { setPython("failed"); setPythonError(error instanceof Error ? error.message : "Python could not be loaded."); });
  }, []);

  const openLanguage = useCallback((next: PlaygroundLanguage) => {
    setLanguage(next);
    setLiveOutput(""); setResult(null); setDraftError("");
    let savedCode: string | null = null, savedInput: string | null = null;
    try {
      savedCode = localStorage.getItem(languageDraftKey(next));
      savedInput = localStorage.getItem(languageInputKey(next));
    } catch { setDraftError("Your browser could not restore the saved draft."); }
    setCode(savedCode ?? PLAYGROUND_LANGUAGES[next].examples[0].code);
    setInput(savedInput ?? "");
    if (next === "python") loadPython();
  }, [loadPython]);

  // ?lang=go opens a language directly.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("lang");
    openLanguage(isPlaygroundLanguage(requested) ? requested : "python");
    return () => abortRef.current?.abort();
  }, [openLanguage]);

  function switchLanguage(next: PlaygroundLanguage) {
    if (next === language || running) return;
    openLanguage(next);
    const url = new URL(window.location.href);
    url.searchParams.set("lang", next);
    window.history.replaceState(null, "", url);
  }

  function save(key: string, value: string) {
    try { localStorage.setItem(key, value); setDraftError(""); }
    catch { setDraftError("Your browser could not save this draft."); }
  }
  const updateCode = (value: string) => { setCode(value); save(languageDraftKey(language), value); };
  const updateInput = (value: string) => { setInput(value); save(languageInputKey(language), value); };
  const loadExample = (next: string) => {
    const untouched = !code.trim() || info.examples.some(example => example.code === code);
    if (!untouched && !window.confirm("Replace your current code with this example?")) return;
    updateCode(next);
  };

  async function run() {
    if (!ready) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true); setResult(null); setLiveOutput("");
    const finished = await runCode(language, code, { input, signal: controller.signal, onOutput: text => setLiveOutput(previous => previous + text) });
    if (abortRef.current !== controller) return;
    abortRef.current = null;
    setResult(finished); setRunning(false);
    // Stopping or timing out ends the Python worker, so start loading the next one.
    if (language === "python" && finished.status === "stopped") loadPython();
  }
  runRef.current = run;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); runRef.current(); }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const output = result?.output ?? liveOutput;
  const pythonFailed = language === "python" && python === "failed";
  const pythonLoading = language === "python" && python === "loading" && !running;

  return <div className="mx-auto max-w-[1700px] space-y-6 px-4 pb-12 pt-6 sm:px-7 lg:px-10 lg:pt-9">
    <PageHeader
      title="Code playground"
      description="Try an idea or practice a problem in Python, JavaScript, Go or Rust. Your code is saved in this browser as you type."
      aside={<Tabs label="Language" value={language} onChange={switchLanguage} items={LANGUAGES}/>}
    />

    {service && <p className="flex items-start gap-3 rounded-xl border border-info-line bg-info-bg px-4 py-3 text-sm leading-6 text-body"><Globe className="mt-1 h-4 w-4 shrink-0 text-info"/><span><strong className="font-semibold text-ink">{info.label} runs online.</strong> When you press Run, your code is sent to the official {service.name} ({service.host}) to be compiled and run. Don&apos;t include passwords or private code.</span></p>}
    {pythonFailed && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-line bg-danger-bg px-4 py-3 text-sm text-danger"><span>{pythonError}</span><button onClick={loadPython} className="rounded-lg border border-danger-line px-3 py-1.5 font-semibold hover:bg-danger/10">Try again</button></div>}
    {draftError && <div role="alert" className="rounded-xl border border-warn-line bg-warn-bg px-4 py-3 text-sm text-warn">{draftError}</div>}

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(330px,0.8fr)]">
      <section className={`min-w-0 ${card}`} aria-label={`${info.label} code editor`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex items-center gap-2"><Code2 className="h-4 w-4 text-accent"/><span className="font-mono text-sm text-ink">{info.filename}</span></div>
          <div className="flex items-center gap-2">
            <button onClick={() => loadExample(info.examples[0].code)} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-2 text-sm text-body hover:bg-raised"><RotateCcw className="h-3.5 w-3.5"/> Reset</button>
            {running
              ? <button key="stop" onClick={() => abortRef.current?.abort()} className="inline-flex items-center gap-2 rounded-lg bg-danger-solid px-4 py-2 text-sm font-semibold text-ink hover:opacity-90"><Square className="h-3.5 w-3.5 fill-current"/> Stop</button>
              : <button key="run" onClick={run} disabled={!ready} className={`${primaryButton} !py-2`}>{pythonLoading ? <><LoaderCircle className="h-4 w-4 animate-spin"/> Loading Python</> : <><Play className="h-4 w-4 fill-current"/> Run</>}</button>}
          </div>
        </div>
        <div className="h-[480px] sm:h-[570px]"><MonacoEditor eager key={language} height="100%" language={info.monaco} theme="vs-dark" value={code} onChange={value => updateCode(value || "")} options={{ ...EDITOR_OPTIONS, insertSpaces: language !== "go", detectIndentation: false }}/></div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3"><span className="mr-1 text-xs text-faint">Examples</span>{info.examples.map(example => <button key={example.name} disabled={running} onClick={() => loadExample(example.code)} className="rounded-md border border-line-strong px-2.5 py-1.5 text-xs text-body hover:border-line-accent hover:text-ink disabled:opacity-50">{example.name}</button>)}</div>
      </section>

      <div className="min-w-0 space-y-5">
        <section className={card} aria-label="Program output">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><Terminal className="h-4 w-4 text-accent"/> Output</h2>
            <button onClick={() => { setLiveOutput(""); setResult(null); }} disabled={running} aria-label="Clear output" title="Clear output" className="rounded p-1.5 text-faint hover:bg-raised hover:text-ink disabled:opacity-40"><Trash2 className="h-4 w-4"/></button>
          </div>
          <div aria-live="polite" className="max-h-[440px] min-h-[240px] space-y-3 overflow-auto bg-sunken p-4 font-mono text-[13px] leading-6">
            {output && <pre className="whitespace-pre-wrap break-words text-ink">{output}</pre>}
            {result?.error && <pre className={`whitespace-pre-wrap break-words ${result.status === "stopped" ? "text-warn" : "text-danger"}`}>{result.error}</pre>}
            {result?.warnings && <details className="text-warn"><summary className="cursor-pointer font-sans text-xs font-semibold">Compiler warnings</summary><pre className="mt-2 whitespace-pre-wrap break-words">{result.warnings}</pre></details>}
            {!output && !result?.error && <p className="font-sans text-sm text-faint">{running ? (service ? "Compiling and running…" : "Running…") : result ? "The program finished without printing anything." : "Press Run, or Ctrl + Enter (⌘ + Enter on a Mac), to see output here."}</p>}
          </div>
          {result && <div className={`flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-xs font-medium ${result.status === "success" ? "text-success" : result.status === "error" ? "text-danger" : "text-warn"}`}>
            <span className="flex items-center gap-2">{result.status === "success" ? <CheckCircle2 className="h-4 w-4"/> : result.status === "error" ? <XCircle className="h-4 w-4"/> : <AlertTriangle className="h-4 w-4"/>}{result.status === "success" ? "Finished" : result.status === "error" ? "Finished with an error" : "Stopped"}</span>
            <span className="flex items-center gap-1 font-normal text-faint"><Clock3 className="h-3.5 w-3.5"/>{result.elapsedMs < 1000 ? `${result.elapsedMs} ms` : `${(result.elapsedMs / 1000).toFixed(1)} s`}{service && " including network"}</span>
          </div>}
        </section>

        <section className={`${card} p-4`}>
          <h2 className="text-sm font-semibold text-ink">Input <span className="font-normal text-faint">(optional)</span></h2>
          {info.inputHelp
            ? <><p className="mt-1 text-xs leading-5 text-subtle">{info.inputHelp}</p><label><span className="sr-only">Program input, one response per line</span><textarea value={input} onChange={event => updateInput(event.target.value)} rows={4} placeholder="Type input here…" className="mt-3 w-full resize-y rounded-lg border border-line-strong bg-sunken p-3 font-mono text-[13px] leading-5 text-ink outline-none placeholder:text-faint focus:border-line-accent"/></label></>
            : <p className="mt-1 text-xs leading-5 text-subtle">The {service?.name} has no standard input. Put test values in your code instead.</p>}
        </section>

        <p className="flex gap-2 px-1 text-xs leading-5 text-faint"><Wifi className="mt-0.5 h-3.5 w-3.5 shrink-0"/>{service ? "Each run starts from scratch and needs an internet connection." : language === "python" ? "Python runs entirely in your browser once it has downloaded. Threads and processes are not available." : "JavaScript runs entirely in your browser, without access to the page."}</p>
      </div>
    </div>
  </div>;
}
