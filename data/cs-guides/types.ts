import type { InterviewQuestion, TopicGuide } from "../topic-guide";

export type CSCategory = "Operating systems" | "Networking" | "Language runtimes" | "Security & cloud" | "AI & GPU systems";

export interface CSModule {
  id: string;
  title: string;
  category: CSCategory;
  /** One or two plain sentences: what it is and why it matters. */
  summary: string;
  guide: TopicGuide;
  /** The details worth knowing by name (3-6). */
  keyConcepts: { term: string; definition: string; interviewSignificance: string }[];
  mermaidDiagram?: string;
  interviewQuestions: InterviewQuestion[];
}
