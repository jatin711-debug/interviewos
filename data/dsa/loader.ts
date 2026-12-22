import type { DSAProblem } from "./types";
import { DSA_PROBLEM_SUMMARIES } from "./index-meta";
import { wrapSafePythonTest } from "./safe-wrapper";

const summaryById = new Map(DSA_PROBLEM_SUMMARIES.map((s) => [s.id, s]));
const chunkCache = new Map<string, Promise<DSAProblem[]>>();
const problemCache = new Map<string, DSAProblem>();

async function importChunk(chunk: string): Promise<DSAProblem[]> {
  switch (chunk) {
    case "arrays_hashing": return (await import("./arrays_hashing")).ARRAYS_HASHING_PROBLEMS;
    case "two_pointers": return (await import("./two_pointers")).TWO_POINTERS_PROBLEMS;
    case "sliding_window": return (await import("./sliding_window")).SLIDING_WINDOW_PROBLEMS;
    case "stack": return (await import("./stack")).STACK_PROBLEMS;
    case "binary_search": return (await import("./binary_search")).BINARY_SEARCH_PROBLEMS;
    case "linked_list": return (await import("./linked_list")).LINKED_LIST_PROBLEMS;
    case "trees": return (await import("./trees")).TREES_PROBLEMS;
    case "tries": return (await import("./tries")).TRIES_PROBLEMS;
    case "heaps": return (await import("./heaps")).HEAPS_PROBLEMS;
    case "backtracking": return (await import("./backtracking")).BACKTRACKING_PROBLEMS;
    case "graphs": return (await import("./graphs")).GRAPHS_PROBLEMS;
    case "dp_1d": return (await import("./dp_1d")).DP_1D_PROBLEMS;
    case "dp_2d": return (await import("./dp_2d")).DP_2D_PROBLEMS;
    case "greedy": return (await import("./greedy")).GREEDY_PROBLEMS;
    case "intervals": return (await import("./intervals")).INTERVALS_PROBLEMS;
    case "core": return (await import("./core")).CORE_PROBLEMS;
    case "expansion": return (await import("./expansion")).EXPANSION_PROBLEMS;
    case "structures": return (await import("./structures")).STRUCTURE_PROBLEMS;
    case "foundations_plus": return (await import("./foundations_plus")).FOUNDATIONS_PLUS_PROBLEMS;
    case "hard_plus": return (await import("./hard_plus")).HARD_PLUS_PROBLEMS;
    case "advanced": return (await import("./advanced")).ADVANCED_PROBLEMS;
    case "senior_essentials": return (await import("./senior_essentials")).SENIOR_ESSENTIALS_PROBLEMS;
    default: return [];
  }
}

function withSafeWrapper(problem: DSAProblem): DSAProblem {
  return {
    ...problem,
    runWrapper: (userCode: string) => wrapSafePythonTest(problem.runWrapper(userCode)),
  };
}

/** Lazily loads a single DSA problem's chunk on demand and caches every problem in that chunk. */
export async function loadProblemById(id: string): Promise<DSAProblem | undefined> {
  const cached = problemCache.get(id);
  if (cached) return cached;
  const meta = summaryById.get(id);
  if (!meta) return undefined;
  let promise = chunkCache.get(meta.chunk);
  if (!promise) {
    promise = importChunk(meta.chunk)
      .then((items) => {
        const wrapped = items.map(withSafeWrapper);
        for (const item of wrapped) problemCache.set(item.id, item);
        return wrapped;
      })
      .catch((err) => {
        chunkCache.delete(meta.chunk);
        throw err;
      });
    chunkCache.set(meta.chunk, promise);
  }
  await promise;
  return problemCache.get(id);
}

/** Synchronous cache peek for instant UI rendering when already loaded. */
export function getCachedProblem(id: string): DSAProblem | undefined {
  return problemCache.get(id);
}
