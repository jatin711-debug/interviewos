import { CheckCircle2, ChevronDown, Lightbulb, ListChecks, MessageCircleQuestion, Sparkles, TriangleAlert } from "lucide-react";
import { CodeView } from "@/components/CodeView";
import { rich } from "@/components/RichText";
import type { PyGuide } from "@/data/python-guides";

const panel = "rounded-2xl border border-line bg-panel";
const heading = "flex items-center gap-2 text-base font-semibold text-ink";

/** The opening of a lesson: an everyday picture, then the idea in plain English. */
export function GuideIntro({ guide }: { guide: Pick<PyGuide, "analogy" | "explain"> }) {
  return <>
    <div className="mt-6 flex gap-3 rounded-xl border border-warn-line bg-warn-bg p-4 sm:p-5">
      <Lightbulb className="mt-1 h-5 w-5 shrink-0 text-warn"/>
      <div><h3 className="text-sm font-semibold text-warn">Think of it like this</h3><p className="mt-1.5 max-w-3xl text-[15px] leading-7 text-body">{rich(guide.analogy)}</p></div>
    </div>
    <h3 className="mt-8 text-base font-semibold text-ink">The idea in plain English</h3>
    <div className="mt-3 max-w-3xl space-y-4 text-[15px] leading-7 text-body">{guide.explain.map((item, i) => <p key={i}>{rich(item)}</p>)}</div>
  </>;
}

/** Numbered notes that explain the code shown above them. */
export function CodeNotes({ title, notes }: { title: string; notes: string[] }) {
  return <section className={`${panel} p-6`}>
    <h3 className={heading}><ListChecks className="h-4 w-4 text-accent"/>{title}</h3>
    <ol className="mt-4 max-w-3xl space-y-3 text-[15px] leading-7 text-body">{notes.map((item, i) => <li key={i} className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-tint-strong text-xs font-semibold text-accent-soft">{i + 1}</span><span className="min-w-0">{rich(item)}</span></li>)}</ol>
  </section>;
}

function Snippet({ kind, code }: { kind: "wrong" | "right"; code: string }) {
  const wrong = kind === "wrong";
  return <figure className={`min-w-0 overflow-hidden rounded-lg border ${wrong ? "border-danger-line" : "border-success-line"}`}>
    <figcaption className={`px-3 py-1.5 text-xs font-semibold ${wrong ? "bg-danger-bg text-danger" : "bg-success-bg text-success"}`}>{wrong ? "Problem" : "Fix"}</figcaption>
    <div style={{ height: code.trimEnd().split("\n").length * 21 + 40 }}><CodeView code={code.trimEnd()} language="python" label={wrong ? "Code with the problem" : "Fixed code"}/></div>
  </figure>;
}

/** What goes wrong, what to remember, and how to talk about it in an interview. */
export function GuideWrapUp({ guide, reference }: { guide: PyGuide; reference: string[] }) {
  return <>
    <section className={`${panel} p-6`}>
      <h3 className={heading}><TriangleAlert className="h-4 w-4 text-warn"/>Common mistakes</h3>
      <ul className="mt-4 space-y-6">{guide.mistakes.map((item, i) => <li key={i}>
        <p className="max-w-3xl text-[15px] leading-7 text-body">{rich(item.text)}</p>
        {item.wrong && item.right && <div className="mt-3 grid items-start gap-3 lg:grid-cols-2"><Snippet kind="wrong" code={item.wrong}/><Snippet kind="right" code={item.right}/></div>}
      </li>)}</ul>
    </section>
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className={`${panel} p-6`}>
        <h3 className={heading}><Sparkles className="h-4 w-4 text-accent"/>Remember this</h3>
        <ul className="mt-3 space-y-2.5 text-sm leading-6 text-body">{guide.takeaways.map((item, i) => <li key={i} className="flex gap-2.5"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-accent-soft"/><span className="min-w-0">{rich(item)}</span></li>)}</ul>
      </section>
      <section className={`${panel} p-6`}>
        <h3 className={heading}><MessageCircleQuestion className="h-4 w-4 text-accent"/>In an interview</h3>
        <p className="mt-3 text-[15px] font-medium leading-7 text-ink">{rich(guide.interview.question)}</p>
        <details key={guide.interview.question} className="group mt-3">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-accent-soft hover:text-ink [&::-webkit-details-marker]:hidden">Show a sample answer<ChevronDown className="h-4 w-4 transition group-open:rotate-180"/></summary>
          <p className="mt-3 text-sm leading-7 text-body">{rich(guide.interview.answer)}</p>
        </details>
      </section>
    </div>
    <details className={`${panel} group`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">Quick reference<ChevronDown className="h-4 w-4 text-subtle transition group-open:rotate-180"/></summary>
      <ul className="max-w-3xl list-disc space-y-3 px-6 pb-6 pl-11 text-sm leading-7 text-body">{reference.map((item, i) => <li key={i}>{item}</li>)}</ul>
    </details>
  </>;
}
