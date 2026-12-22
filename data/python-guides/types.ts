/** A mistake people really make, and the fix. Both snippets are short and shown side by side. */
export interface PyMistake {
  /** What goes wrong and why, in 1-3 sentences. `code` and **bold** spans are rendered. */
  text: string;
  wrong?: string;
  right?: string;
}

/**
 * The explanation layer of a Python course lesson, keyed by lesson id in data/python-guides/*.ts.
 * The lesson itself (data/python-course*.ts) keeps its summary, reference points, worked example and challenge.
 * See AUTHORING.md for the writing rules and scripts/verify-python-guides.mjs for the checks.
 */
export interface PyGuide {
  level: "Beginner" | "Intermediate" | "Advanced";
  /** A real-world picture of the idea, 2-4 sentences. */
  analogy: string;
  /** The idea in plain English, 4-6 short paragraphs. Define every term the first time it appears. */
  explain: string[];
  /** The smallest program that shows the idea, with comments. */
  simpleCode: string;
  /** Exact stdout of simpleCode. */
  simpleOutput: string;
  /** "local" when simpleCode needs threads, processes or its own event loop. Defaults to "browser". */
  simpleRuntime?: "browser" | "local" | "pydantic";
  /** How simpleCode works, one item per important part, in reading order. */
  codeNotes: string[];
  /** How the lesson's own worked example (PythonLesson.code) works, in reading order. */
  exampleNotes: string[];
  mistakes: PyMistake[];
  /** What to remember, 3-5 short bullets. */
  takeaways: string[];
  /** A question an interviewer might ask about this topic, with a model answer you could say out loud. */
  interview: { question: string; answer: string };
  /** How the challenge's reference solution works, in reading order. Shown with the solution. */
  solutionNotes: string[];
}
