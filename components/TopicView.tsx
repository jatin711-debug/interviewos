"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, MessageCircleQuestion, Sparkles, TriangleAlert, Workflow } from "lucide-react";
import { CodePanel } from "@/components/CodePanel";
import { MermaidViewer } from "@/components/MermaidViewer";
import { CodeNotes, GuideIntro } from "@/components/PythonGuide";
import { rich } from "@/components/RichText";
import type { InterviewQuestion, TopicExample, TopicGuide } from "@/data/topic-guide";

export interface Topic {
  id: string;
  title: string;
  category: string;
  summary: string;
  guide: TopicGuide;
  mermaidDiagram?: string;
  interviewQuestions: InterviewQuestion[];
}

const LEVEL = { Beginner: "bg-success-bg text-success", Intermediate: "bg-info-bg text-info", Advanced: "bg-warn-bg text-warn" } as const;
const panel = "rounded-2xl border border-line bg-panel";
const heading = "flex items-center gap-2 text-base font-semibold text-ink";
const EXAMPLE_NOTE: Partial<Record<TopicExample["language"], string>> = {
  sql: "SQL, checked on SQLite.",
  postgres: "PostgreSQL syntax, shown for reading.",
};

interface Props<T extends Topic> {
  /** In study order; topics of one category must be next to each other. */
  topics: T[];
  /** Query parameter that holds the open topic, so topics can be linked to. */
  param: string;
  label: string;
  /** The topic's own details, shown after the example. */
  children: (topic: T) => ReactNode;
}

/** A list of topics beside the beginner-first page of the selected one. Used by CS fundamentals and Databases. */
export function TopicView<T extends Topic>({ topics, param, label, children }: Props<T>) {
  const [id, setId] = useState(topics[0].id);
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get(param);
    if (requested && topics.some(topic => topic.id === requested)) setId(requested);
  }, [param, topics]);

  function select(next: string) {
    setId(next);
    const url = new URL(window.location.href);
    url.searchParams.set(param, next);
    window.history.replaceState(null, "", url);
    contentRef.current?.scrollIntoView({ block: "start" });
  }

  const index = topics.findIndex(topic => topic.id === id);
  const topic = topics[index];
  const { guide } = topic;
  const { example } = guide;
  const categories = [...new Set(topics.map(item => item.category))];

  return <div className="grid items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
    <nav aria-label={label} className={`${panel} min-w-0 p-4`}>
      <label className="block xl:hidden"><span className="text-xs font-medium text-subtle">{label}</span>
        <select value={id} onChange={event => select(event.target.value)} className="mt-2 w-full rounded-lg border border-line-strong bg-sunken px-3 py-2.5 text-sm text-ink">
          {categories.map(category => <optgroup key={category} label={category}>{topics.filter(item => item.category === category).map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</optgroup>)}
        </select>
      </label>
      <div className="hidden space-y-4 xl:block">{categories.map(category => <div key={category}>
        <p className="px-2.5 pb-1 text-xs font-semibold text-faint">{category}</p>
        {topics.filter(item => item.category === category).map(item => <button key={item.id} onClick={() => select(item.id)} aria-current={item.id === id ? "true" : undefined} className={`w-full rounded-lg px-2.5 py-2.5 text-left text-sm leading-5 transition ${item.id === id ? "bg-tint-strong text-ink" : "text-subtle hover:bg-raised hover:text-ink"}`}>{item.title}</button>)}
      </div>)}</div>
    </nav>

    <div ref={contentRef} key={id} className="min-w-0 scroll-mt-20 space-y-5 md:scroll-mt-6">
      <section className={`${panel} p-6 sm:p-7`}>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold"><span className="rounded-md bg-tint-strong px-2.5 py-1.5 text-accent-soft">{topic.category}</span><span className={`rounded-md px-2.5 py-1.5 ${LEVEL[guide.level]}`}>{guide.level}</span></div>
        <h2 className="mt-4 text-2xl font-semibold tracking-[-0.035em] text-ink sm:text-3xl">{topic.title}</h2>
        <p className="mt-3 max-w-3xl text-base leading-7 text-subtle">{rich(topic.summary)}</p>
        <GuideIntro guide={guide}/>
      </section>

      <CodePanel title={example.title} code={example.code.trim()} language={example.language === "postgres" ? "sql" : example.language} runnable expectedOutput={example.output?.trim()} note={EXAMPLE_NOTE[example.language]}/>
      <CodeNotes title={example.output ? "How this example works" : "Reading the example"} notes={example.notes}/>

      {children(topic)}

      {topic.mermaidDiagram && <section className={`${panel} p-6`}><h3 className={`${heading} mb-4`}><Workflow className="h-4 w-4 text-accent"/>The picture</h3><MermaidViewer chart={topic.mermaidDiagram}/></section>}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className={`${panel} p-6`}>
          <h3 className={heading}><TriangleAlert className="h-4 w-4 text-warn"/>Common mistakes</h3>
          <ul className="mt-3 list-disc space-y-2.5 pl-5 text-sm leading-6 text-body marker:text-warn">{guide.mistakes.map((item, i) => <li key={i}>{rich(item)}</li>)}</ul>
        </section>
        <section className={`${panel} p-6`}>
          <h3 className={heading}><Sparkles className="h-4 w-4 text-accent"/>Remember this</h3>
          <ul className="mt-3 space-y-2.5 text-sm leading-6 text-body">{guide.takeaways.map((item, i) => <li key={i} className="flex gap-2.5"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-accent-soft"/><span className="min-w-0">{rich(item)}</span></li>)}</ul>
        </section>
      </div>

      <section className={`${panel} p-6`}>
        <h3 className={heading}><MessageCircleQuestion className="h-4 w-4 text-accent"/>Interview questions</h3>
        <p className="mt-1 text-sm text-subtle">Answer out loud first, then compare.</p>
        <div className="mt-3 divide-y divide-line">{topic.interviewQuestions.map(({ question, answer }) => <details key={question} className="group py-3">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-[15px] font-medium leading-7 text-ink hover:text-accent-soft [&::-webkit-details-marker]:hidden"><span>{rich(question)}</span><ChevronDown className="mt-1.5 h-4 w-4 shrink-0 text-subtle transition group-open:rotate-180"/></summary>
          <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-7 text-body">{rich(answer)}</p>
        </details>)}</div>
      </section>

      <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4 text-sm`}>
        <button onClick={() => select(topics[index - 1].id)} disabled={index === 0} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-subtle hover:bg-raised disabled:opacity-40"><ArrowLeft className="h-4 w-4"/>Previous</button>
        <span className="text-xs text-faint">{index + 1} of {topics.length}</span>
        <button onClick={() => select(topics[index + 1].id)} disabled={index === topics.length - 1} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-body hover:bg-raised disabled:opacity-40">Next<ArrowRight className="h-4 w-4"/></button>
      </div>
    </div>
  </div>;
}
