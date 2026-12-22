"use client";

// One entry point for running a program in any playground language.
//   Python, JavaScript: in this browser (Pyodide and a Web Worker).
//   Go, Rust:           compiled and run by the official Go and Rust playground services, because neither
//                       compiler is practical to ship to a browser. The page must say so: code leaves the device.
import type { PlaygroundLanguage } from "@/data/playground";
import { asset } from "@/lib/base-path";
import { runPython } from "@/lib/browser-python";

export interface CodeRun {
  status: "success" | "error" | "stopped";
  /** What the program printed, in order. */
  output: string;
  /** Compiler errors, an uncaught exception, or why the program could not run. */
  error?: string;
  /** Compiler or vet warnings from a run that still worked. */
  warnings?: string;
  /** Wall time. For remote languages this includes the network and compiling. */
  elapsedMs: number;
}

export interface CodeRunOptions {
  input?: string;
  signal?: AbortSignal;
  /** Called with each piece of output as it is printed (browser languages only). */
  onOutput?: (text: string) => void;
}

export const REMOTE_SERVICES = {
  go: { name: "Go Playground", host: "play.golang.org" },
  rust: { name: "Rust Playground", host: "play.rust-lang.org" },
} as const;
export type RemoteLanguage = keyof typeof REMOTE_SERVICES;
export const isRemote = (language: string): language is RemoteLanguage => language in REMOTE_SERVICES;

const BROWSER_LIMIT_MS = 20_000;
const REMOTE_LIMIT_MS = 45_000;
type Outcome = Omit<CodeRun, "elapsedMs">;

export async function runCode(language: PlaygroundLanguage, code: string, options: CodeRunOptions = {}): Promise<CodeRun> {
  const started = performance.now();
  const outcome = language === "python" ? await python(code, options)
    : language === "javascript" ? await javascript(code, options)
    : await remote(language, code, options);
  return { ...outcome, elapsedMs: Math.round(performance.now() - started) };
}

async function python(code: string, { input, signal, onOutput }: CodeRunOptions): Promise<Outcome> {
  const run = await runPython(code, { input, signal, onOutput, timeoutMs: BROWSER_LIMIT_MS });
  const stopped = run.timedOut || Boolean(signal?.aborted);
  return { status: stopped ? "stopped" : run.error ? "error" : "success", output: run.output, error: signal?.aborted ? "Stopped." : run.error };
}

function javascript(code: string, { input = "", signal, onOutput }: CodeRunOptions): Promise<Outcome> {
  return new Promise(resolve => {
    let worker: Worker;
    try { worker = new Worker(asset("/javascript-worker.js")); }
    catch { resolve({ status: "error", output: "", error: "Your browser could not start the JavaScript worker." }); return; }
    let output = "";
    const finish = (status: CodeRun["status"], error?: string) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      worker.terminate();
      resolve({ status, output, error });
    };
    const abort = () => finish("stopped", "Stopped.");
    const timer = setTimeout(() => finish("stopped", `Stopped after ${BROWSER_LIMIT_MS / 1000} seconds.`), BROWSER_LIMIT_MS);
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = ({ data }) => {
      if (data.type === "output") { output += data.text; onOutput?.(data.text); }
      else if (data.type === "done") finish("success");
      else if (data.type === "run-error") finish("error", data.error);
    };
    worker.onerror = event => { event.preventDefault(); finish("error", event.message || "The JavaScript worker crashed."); };
    worker.postMessage({ type: "run", code, input });
  });
}

async function remote(language: RemoteLanguage, code: string, { signal }: CodeRunOptions): Promise<Outcome> {
  const { name } = REMOTE_SERVICES[language];
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, REMOTE_LIMIT_MS);
  try {
    return await (language === "go" ? go : rust)(code, controller.signal);
  } catch (error) {
    if (signal?.aborted) return { status: "stopped", output: "", error: "Stopped." };
    if (controller.signal.aborted) return { status: "stopped", output: "", error: `The ${name} did not answer within ${REMOTE_LIMIT_MS / 1000} seconds. Try again.` };
    if (error instanceof ServiceError) return { status: "error", output: "", error: `The ${name} could not run this code: ${error.message}` };
    return { status: "error", output: "", error: `Could not reach the ${name}. Check your internet connection and try again.` };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

class ServiceError extends Error {}
async function readJson<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok || !body) throw new ServiceError(body?.error || (response.status === 429 ? "too many requests, so wait a moment and try again." : `it returned status ${response.status}.`));
  return body;
}

interface GoResponse { Errors: string; Events: { Message: string; Kind: "stdout" | "stderr" }[] | null; Status: number; VetErrors?: string }
async function go(code: string, signal: AbortSignal): Promise<Outcome> {
  const response = await fetch("https://play.golang.org/compile", { method: "POST", signal, credentials: "omit", referrerPolicy: "no-referrer", body: new URLSearchParams({ version: "2", withVet: "true", body: code }) });
  const result = await readJson<GoResponse>(response);
  const tidy = (text: string) => text.replaceAll("./prog.go:", "main.go:").replaceAll("prog.go:", "main.go:").trimEnd();
  if (result.Errors) return { status: "error", output: "", error: tidy(result.Errors) };
  // A program may write to stderr and still succeed, so only a non-zero exit code counts as an error.
  const output = (result.Events ?? []).map(event => event.Message).join("");
  return {
    status: result.Status === 0 ? "success" : "error",
    output,
    error: result.Status === 0 ? undefined : `Program exited with status ${result.Status}.`,
    warnings: result.VetErrors ? tidy(result.VetErrors) : undefined,
  };
}

interface RustResponse { success: boolean; exitDetail: string; stdout: string; stderr: string }
async function rust(code: string, signal: AbortSignal): Promise<Outcome> {
  const response = await fetch("https://play.rust-lang.org/execute", {
    method: "POST", signal, credentials: "omit", referrerPolicy: "no-referrer", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ channel: "stable", mode: "debug", edition: "2024", crateType: "bin", tests: false, backtrace: false, code }),
  });
  const result = await readJson<RustResponse>(response);
  // stderr mixes cargo's progress lines, compiler messages and the program's own stderr. Cargo prints "Running"
  // once compiling has worked, so what comes before it is warnings and what comes after is the program's.
  const running = /^ +Running `.*`\n?/m.exec(result.stderr);
  const clean = (text: string) => text.replace(/^ +(Compiling|Finished|Running) .*\n?/gm, "").replaceAll("src/main.rs:", "main.rs:").trim();
  if (!running) return { status: result.success ? "success" : "error", output: result.stdout, error: clean(result.stderr) || result.exitDetail };
  const warnings = clean(result.stderr.slice(0, running.index)).replace(/^warning: `playground` .*$/gm, "").trim() || undefined;
  const programErrors = clean(result.stderr.slice(running.index + running[0].length));
  if (!result.success) return { status: "error", output: result.stdout, error: programErrors || result.exitDetail, warnings };
  return { status: "success", output: result.stdout + (programErrors ? `${result.stdout && !result.stdout.endsWith("\n") ? "\n" : ""}${programErrors}\n` : ""), warnings };
}
