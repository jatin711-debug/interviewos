/**
 * The beginner-first layer shared by the CS fundamentals guides and the Databases topics.
 * Rules and tone: data/TOPIC-AUTHORING.md. Checked by scripts/verify-topics.mjs.
 */
export interface TopicExample {
  title: string;
  /**
   * python, go, rust: run by the verifier, and by the reader from the page.
   * sql: run by the verifier on SQLite (every SELECT's rows are printed as `a | b`).
   * postgres, text: shown only, never run, so `output` must be left out.
   */
  language: "python" | "go" | "rust" | "sql" | "postgres" | "text";
  code: string;
  /** Exact output of `code`. Filled in by `verify-topics.mjs --write`. */
  output?: string;
  /** What the example shows, in reading order (2-6). */
  notes: string[];
}

export interface TopicGuide {
  level: "Beginner" | "Intermediate" | "Advanced";
  /** An everyday picture of the idea, 2-4 sentences. */
  analogy: string;
  /** The idea in plain English (3-6 short paragraphs). Define each term the first time, in **bold**. */
  explain: string[];
  example: TopicExample;
  /** What people get wrong, and what to do instead (2-4). */
  mistakes: string[];
  /** One-line things to remember (3-5). */
  takeaways: string[];
}

export interface InterviewQuestion { question: string; answer: string }
