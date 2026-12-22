import type { PyGuide } from "./types";

export type { PyGuide, PyMistake } from "./types";

type Guides = Record<string, PyGuide>;
/** Python course module id -> its guides. Split by module so a lesson only downloads what it shows. */
const LOADERS: Record<string, () => Promise<Guides>> = {
  essentials: async () => {
    const [values, rest] = await Promise.all([import("./essentials-values"), import("./essentials")]);
    return { ...values.VALUES_GUIDE, ...rest.ESSENTIALS_GUIDES };
  },
  collections: () => import("./collections").then(module => module.COLLECTIONS_GUIDES),
  "algorithm-thinking": () => import("./algorithm-thinking").then(module => module.ALGORITHM_GUIDES),
  programming: () => import("./programming").then(module => module.PROGRAMMING_GUIDES),
  pydantic: () => import("./pydantic").then(module => module.PYDANTIC_GUIDES),
  concurrency: () => import("./concurrency").then(module => module.CONCURRENCY_GUIDES),
  advanced: () => import("./advanced").then(module => module.ADVANCED_GUIDES),
  internals: () => import("./internals").then(module => module.INTERNALS_GUIDES),
};

export async function loadPythonGuide(moduleId: string, lessonId: string): Promise<PyGuide | undefined> {
  return (await LOADERS[moduleId]?.())?.[lessonId];
}
