"use client";

import React, { useMemo, useState } from "react";
import { CS_MODULES, FLASHCARDS, CSModule } from "@/data/cs_fundamentals";
import { SpacedRepetitionDeck } from "@/components/SpacedRepetitionDeck";
import { NEW_CARDS_PER_DAY } from "@/lib/flashcard-queue";
import {
  Brain,
  BookOpen,
  Zap,
} from "lucide-react";
import { rich } from "@/components/RichText";
import { PageHeader, Tabs } from "@/components/PageHeader";

const ALL = "ALL";

// Filter pills derived from the deck itself (first-appearance order), with card counts.
const CATEGORY_FILTERS: Array<{ name: string; count: number }> = [
  { name: ALL, count: FLASHCARDS.length },
  ...Array.from(
    FLASHCARDS.reduce((counts, card) => counts.set(card.category, (counts.get(card.category) ?? 0) + 1), new Map<string, number>()),
    ([name, count]) => ({ name, count }),
  ),
];

export default function CSFundamentalsPage() {
  const [activeTab, setActiveTab] = useState<"flashcards" | "deep-dive">("flashcards");
  const [selectedModule, setSelectedModule] = useState<CSModule>(CS_MODULES[0]);
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL);

  // Stable per category so the deck only rebuilds its queue when the filter changes.
  const filteredCards = useMemo(
    () => (selectedCategory === ALL ? FLASHCARDS : FLASHCARDS.filter((c) => c.category === selectedCategory)),
    [selectedCategory],
  );

  return (
    <div className="px-4 py-6 sm:px-7 lg:px-10 lg:py-9 max-w-[1600px] mx-auto space-y-7 animate-fadeIn">
      <PageHeader
        title="CS fundamentals"
        description={`Short guides to language runtimes and operating systems, plus spaced-repetition flashcards. You get up to ${NEW_CARDS_PER_DAY} new cards a day.`}
        aside={<Tabs label="CS fundamentals sections" value={activeTab} onChange={setActiveTab} items={[
          { id: "flashcards", label: "Flashcards", icon: Brain, count: FLASHCARDS.length },
          { id: "deep-dive", label: "Guides", icon: BookOpen, count: CS_MODULES.length },
        ]} />}
      />

      {/* VIEW 1: SM-2 Spaced Repetition Deck */}
      {activeTab === "flashcards" && (
        <div className="space-y-6">
          {/* Category Filter Pills */}
          <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
            {CATEGORY_FILTERS.map(({ name, count }) => (
              <button
                key={name}
                onClick={() => setSelectedCategory(name)}
                className={`px-3 py-1.5 rounded-lg border whitespace-nowrap transition cursor-pointer ${
                  selectedCategory === name
                    ? "bg-tint-strong text-accent-soft border-line-accent"
                    : "bg-panel text-subtle border-line hover:border-line-strong"
                }`}
              >
                {name}
                <span className={`ml-1.5 ${selectedCategory === name ? "text-accent-soft" : "text-faint"}`}>{count}</span>
              </button>
            ))}
          </div>

          {/* Keyed by category: switching filters starts a fresh session from the latest saved state. */}
          <SpacedRepetitionDeck key={selectedCategory} cards={filteredCards} />
        </div>
      )}

      {/* VIEW 2: Curriculum Deep Dive Modules */}
      {activeTab === "deep-dive" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-2">
            {CS_MODULES.map((mod) => {
              const isSelected = selectedModule.id === mod.id;
              return (
                <button
                  key={mod.id}
                  onClick={() => setSelectedModule(mod)}
                  className={`w-full text-left p-4 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? "bg-tint border-line-accent"
                      : "bg-panel border-line hover:border-line-strong"
                  }`}
                >
                  <div className="text-xs font-medium text-accent-soft">{mod.category}</div>
                  <div className="text-sm font-semibold text-ink mt-1">{mod.title}</div>
                  <p className="text-sm leading-6 text-subtle mt-2 line-clamp-2">{mod.summary}</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 p-6 rounded-2xl bg-panel border border-line space-y-6">
            <div>
              <span className="text-xs font-medium text-accent-soft">{selectedModule.category}</span>
              <h2 className="text-xl font-bold text-ink mt-1">{selectedModule.title}</h2>
              <p className="text-sm text-body mt-2 leading-relaxed">{selectedModule.summary}</p>
            </div>

            <div className="space-y-4">
              <div className="text-base font-semibold text-ink">
                Key concepts
              </div>
              {selectedModule.keyConcepts.map((concept, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-panel border border-line space-y-3 text-sm">
                  <div className="text-base font-semibold text-ink flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-accent" />
                    {concept.term}
                  </div>
                  <div className="text-body leading-relaxed">
                    {rich(concept.definition)}
                  </div>
                  <div className="rounded-lg border border-line-strong bg-tint p-3 text-sm leading-6 text-body">
                    <strong className="text-accent-soft">Why interviewers ask: </strong>
                    {rich(concept.interviewSignificance)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
