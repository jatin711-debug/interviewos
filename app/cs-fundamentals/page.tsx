"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { FLASHCARDS } from "@/data/cs_fundamentals";
import { SpacedRepetitionDeck } from "@/components/SpacedRepetitionDeck";
import { NEW_CARDS_PER_DAY } from "@/lib/flashcard-queue";
import {
  Brain,
  BookOpen,
} from "lucide-react";
import { PageHeader, Tabs } from "@/components/PageHeader";

// The guides are a large download, so they load when their tab opens.
const CsGuides = dynamic(() => import("@/components/CsGuides"), { loading: () => <p className="text-sm text-faint">Loading the guides…</p> });
const ALL = "All";

// Filter pills derived from the deck itself (first-appearance order), with card counts.
const CATEGORY_FILTERS: Array<{ name: string; count: number }> = [
  { name: ALL, count: FLASHCARDS.length },
  ...Array.from(
    FLASHCARDS.reduce((counts, card) => counts.set(card.category, (counts.get(card.category) ?? 0) + 1), new Map<string, number>()),
    ([name, count]) => ({ name, count }),
  ),
];

export default function CSFundamentalsPage() {
  const [activeTab, setActiveTab] = useState<"flashcards" | "guides">("flashcards");
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL);

  // ?guide=<id> opens a guide directly (TopicView reads which one).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("guide")) setActiveTab("guides");
  }, []);

  function openTab(tab: "flashcards" | "guides") {
    setActiveTab(tab);
    if (tab === "guides") return;
    const url = new URL(window.location.href);
    url.searchParams.delete("guide");
    window.history.replaceState(null, "", url);
  }

  // Stable per category so the deck only rebuilds its queue when the filter changes.
  const filteredCards = useMemo(
    () => (selectedCategory === ALL ? FLASHCARDS : FLASHCARDS.filter((c) => c.category === selectedCategory)),
    [selectedCategory],
  );

  return (
    <div className="px-4 py-6 sm:px-7 lg:px-10 lg:py-9 max-w-[1600px] mx-auto space-y-7 animate-fadeIn">
      <PageHeader
        title="CS fundamentals"
        description={`Guides to operating systems, networking, language runtimes, security, cloud and AI systems, plus spaced-repetition flashcards. You get up to ${NEW_CARDS_PER_DAY} new cards a day.`}
        aside={<Tabs label="CS fundamentals sections" value={activeTab} onChange={openTab} items={[
          { id: "flashcards", label: "Flashcards", icon: Brain, count: FLASHCARDS.length },
          { id: "guides", label: "Guides", icon: BookOpen },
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

      {/* VIEW 2: Guides */}
      {activeTab === "guides" && <CsGuides />}
    </div>
  );
}
