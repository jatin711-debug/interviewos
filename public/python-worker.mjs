// Python (Pyodide) runs in a module worker so the page stays responsive and a run can be stopped
// by terminating the worker. Used by lesson examples, the playground and graded challenges.
//
// Messages in:  { type: "run", code, input, imports? }  (imports: extra source to scan for packages to load)
// Messages out: { type: "ready" } once Pyodide has loaded, then for each run
//               { type: "output", text }  (stdout and stderr, in order)
//               { type: "done" } or { type: "run-error", error }
//               { type: "crashed", error } if Pyodide itself broke; the page must then start a new worker
// Graded scripts print progress markers ("@@IVOS_..."); those are flushed at once so the page
// can enforce a per-check time limit by terminating the worker.
import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.4/full/pyodide.mjs";

const RESET_LOGGING = `
def _reset_logging():
    import sys
    if "logging" in sys.modules:
        root = sys.modules["logging"].getLogger()
        for handler in root.handlers[:]:
            root.removeHandler(handler)
        root.setLevel("WARNING")
_reset_logging()
`;

// "Loading pydantic..." is not part of the program's output. Failures still surface when the import fails.
const quiet = { messageCallback() {} };

let pyodide;
let busy = false;
let flushOutput = () => {};

// After a fatal error Pyodide can't run anything else, and the pending run may never settle.
function reportCrash(error) {
  flushOutput();
  const stack = /call stack|recursion/i.test(String(error?.message || error));
  self.postMessage({
    type: "crashed",
    error: stack
      ? "Browser Python ran out of stack space, so it was restarted. This usually comes from very deep recursion, or from freeing a very long chain of linked objects at once. Try a smaller input."
      : "Browser Python crashed while running this code, so it was restarted.",
  });
}

async function initialize() {
  try {
    pyodide = await loadPyodide();
    if (pyodide._api) pyodide._api.on_fatal = reportCrash;
    self.postMessage({ type: "ready" });
  } catch (error) {
    self.postMessage({ type: "init-error", error: String(error?.message || error) });
  }
}

self.onmessage = async ({ data }) => {
  if (data?.type !== "run" || busy || !pyodide) return;
  busy = true;
  const { code, input, imports } = data;
  let outputSize = 0;
  let pending = "";
  let truncated = false;
  const limit = 400_000;
  const decoder = new TextDecoder();
  const flush = () => {
    if (pending) self.postMessage({ type: "output", text: pending });
    pending = "";
  };
  flushOutput = flush;
  const writer = {
    write(buffer) {
      const text = decoder.decode(buffer, { stream: true });
      const remaining = Math.max(0, limit - outputSize);
      if (remaining) {
        pending += text.slice(0, remaining);
        outputSize += Math.min(text.length, remaining);
        if (pending.length >= 2048 || text.includes("@@IVOS_")) flush();
      }
      if (text.length > remaining && !truncated) {
        pending += "\n[Output truncated.]\n";
        truncated = true;
        flush();
      }
      return buffer.length;
    },
  };
  const lines = input ? input.replace(/\r\n?/g, "\n").split("\n") : [];
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  let line = 0;
  pyodide.setStdin({ stdin: () => lines[line++] });
  pyodide.setStdout(writer);
  pyodide.setStderr(writer);
  let globals;
  let dict;
  try {
    // Load any packages the code imports that are not part of the core build (e.g. sqlite3).
    // Graded scripts embed the learner's code as a string, so the page also passes it in `imports`.
    await pyodide.loadPackagesFromImports(code, quiet);
    if (imports) await pyodide.loadPackagesFromImports(imports, quiet);
    dict = pyodide.globals.get("dict");
    globals = dict();
    globals.set("__name__", "__main__");
    // Logging setup lives in the module, not the namespace, so an earlier run would make basicConfig() a no-op.
    pyodide.runPython(RESET_LOGGING);
    // A fresh namespace keeps a previous run from changing the next one.
    const result = await pyodide.runPythonAsync(code, { globals });
    if (result && typeof result.destroy === "function") result.destroy();
    pending += decoder.decode();
    flush();
    self.postMessage({ type: "done" });
  } catch (error) {
    if (error?.pyodide_fatal_error) { reportCrash(error); return; }
    pending += decoder.decode();
    flush();
    self.postMessage({ type: "run-error", error: String(error?.message || error) });
  } finally {
    globals?.destroy();
    dict?.destroy();
    busy = false;
  }
};

initialize();
