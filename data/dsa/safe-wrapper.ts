/**
 * Wraps any DSA runWrapper script inside a safe exec() guard so that:
 * - Multiline strings and indentation in userCode are never mutated.
 * - Any unhandled SyntaxError or runtime exception (including legacy wrappers
 *   that dereference None when a method is unimplemented) is reported cleanly
 *   as a structured JSON test failure.
 */
export function wrapSafePythonTest(script: string): string {
  return `import json as __ivos_json
__ivos_src = ${JSON.stringify(script)}
try:
    __ivos_ns = {"__name__": "__main__"}
    exec(compile(__ivos_src, "<solution>", "exec"), __ivos_ns, __ivos_ns)
except Exception as __ivos_exc:
    __ivos_msg = f"{type(__ivos_exc).__name__}: {__ivos_exc}"
    print("JSON_OUTPUT_START")
    print(__ivos_json.dumps({
        "allPassed": False,
        "results": [{"testCase": 1, "passed": False, "error": __ivos_msg}]
    }))
    print("JSON_OUTPUT_END")
`;
}
