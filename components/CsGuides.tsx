import { TopicView } from "@/components/TopicView";
import { rich } from "@/components/RichText";
import { CS_GUIDES } from "@/data/cs-guides";

/** Loaded on demand by the CS fundamentals page, so opening the flashcards doesn't download the guides. */
export default function CsGuides() {
  return <TopicView topics={CS_GUIDES} param="guide" label="Guides">{topic =>
    <section className="rounded-2xl border border-line bg-panel p-6">
      <h3 className="text-base font-semibold text-ink">Key ideas to know by name</h3>
      <dl className="mt-3 divide-y divide-line">{topic.keyConcepts.map(({ term, definition, interviewSignificance }) => <div key={term} className="py-4 last:pb-0">
        <dt className="text-[15px] font-semibold text-ink">{rich(term)}</dt>
        <dd className="mt-1.5 max-w-3xl space-y-2 text-[15px] leading-7 text-body"><p>{rich(definition)}</p><p className="text-sm leading-6 text-subtle"><strong className="font-semibold text-accent-soft">Why interviewers ask: </strong>{rich(interviewSignificance)}</p></dd>
      </div>)}</dl>
    </section>
  }</TopicView>;
}
