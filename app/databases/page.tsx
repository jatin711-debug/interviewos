"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { DB_TOPICS, DB_DECISION_MATRIX, DBTopic } from "@/data/databases";
import { MermaidViewer } from "@/components/MermaidViewer";
import { rich } from "@/components/RichText";
import {
  HelpCircle,
  Table,
  HardDrive,
  GitCompare,
  Code2,
} from "lucide-react";
import { PageHeader, Tabs } from "@/components/PageHeader";

// Loaded only when the SQL practice tab opens: it brings the challenge data and the editor.
const SqlPractice = dynamic(() => import("@/components/sql/SqlPractice").then(module => module.SqlPractice), {
  loading: () => <div className="rounded-2xl border border-line bg-panel p-6 text-sm text-faint">Loading SQL practice…</div>,
});

type Tab = "topics" | "matrix" | "sql";
const TABS: Tab[] = ["topics", "matrix", "sql"];

export default function DatabaseInternalsPage() {
  const [activeTab, setActiveTab] = useState<Tab>("topics");
  const [selectedTopic, setSelectedTopic] = useState<DBTopic>(DB_TOPICS[0]);

  // ?tab=sql opens SQL practice directly (SqlPractice reads ?sql=<id> for the problem).
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (tab && TABS.includes(tab)) setActiveTab(tab);
  }, []);

  function openTab(tab: Tab) {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    if (tab === "topics") url.searchParams.delete("tab");
    else url.searchParams.set("tab", tab);
    if (tab !== "sql") url.searchParams.delete("sql");
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="px-4 py-6 sm:px-7 lg:px-10 lg:py-9 max-w-[1600px] mx-auto space-y-7 animate-fadeIn">
      <PageHeader
        title="Databases"
        description="How databases store, protect and replicate data, how to choose between them, and graded SQL practice."
        aside={<Tabs label="Database sections" value={activeTab} onChange={openTab} items={[
          { id: "topics", label: "How databases work", icon: HardDrive },
          { id: "matrix", label: "SQL vs NoSQL", icon: Table },
          { id: "sql", label: "SQL practice", icon: Code2 },
        ]} />}
      />

      {/* VIEW 1: Core Storage Topics */}
      {activeTab === "topics" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Topic selector */}
          <div className="lg:col-span-4 space-y-2">
            {DB_TOPICS.map((topic) => {
              const isSelected = selectedTopic.id === topic.id;
              return (
                <button
                  key={topic.id}
                  onClick={() => setSelectedTopic(topic)}
                  className={`w-full text-left p-4 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? "bg-tint border-line-accent shadow-md"
                      : "bg-panel border-line hover:border-line-strong"
                  }`}
                >
                  <div className="text-xs font-medium text-accent-soft">{topic.category}</div>
                  <div className="text-sm font-semibold text-ink mt-1">{topic.title}</div>
                  <p className="text-sm leading-6 text-subtle mt-2 line-clamp-2">{topic.summary}</p>
                </button>
              );
            })}
          </div>

          {/* Deep dive content */}
          <div className="lg:col-span-8 p-6 rounded-2xl bg-panel border border-line space-y-6">
            <div>
              <span className="text-xs font-medium text-accent-soft">{selectedTopic.category}</span>
              <h2 className="text-xl font-bold text-ink mt-1">{selectedTopic.title}</h2>
              <p className="text-sm text-body mt-2 leading-relaxed">{selectedTopic.summary}</p>
            </div>

            {/* Deep dive bullet breakdown */}
            <div className="space-y-2">
              <div className="text-base font-semibold text-ink ">
                How it works
              </div>
              <ul className="max-w-3xl space-y-3 text-[15px] leading-7 text-body">
                {selectedTopic.deepDive.map((item, i) => {
                  // "1. Read Committed: ..." is a step under the bullet before it; the text before a colon is the term.
                  const [, number, term, rest] = /^(?:(\d+)\. )?(?:([^:.]{2,70}): )?([\s\S]*)$/.exec(item) ?? [];
                  return (
                    <li key={i} className={`flex gap-3 ${number ? "ml-6" : ""}`}>
                      {number ? <span className="w-4 shrink-0 text-right font-semibold tabular-nums text-accent-soft">{number}</span> : <span className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
                      <span>{term && <strong className="font-semibold text-ink">{term}: </strong>}{rich(rest ?? item)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Trade-Off Table if present */}
            {selectedTopic.tradeOffTable && selectedTopic.tradeOffTable.length > 0 && (
              <div className="space-y-2">
                <div className="text-base font-semibold text-ink  flex items-center gap-1.5">
                  <GitCompare className="w-3.5 h-3.5" />
                  Trade-offs
                </div>
                <div className="border border-line rounded-xl overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-panel border-b border-line text-subtle font-mono">
                      <tr>
                        <th className="p-3">Aspect</th>
                        <th className="p-3">Option A</th>
                        <th className="p-3">Option B</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line bg-sunken">
                      {selectedTopic.tradeOffTable.map((row, idx) => (
                        <tr key={idx} className="hover:bg-panel">
                          <td className="p-3 font-semibold text-ink">
                            {row.dimension}
                          </td>
                          <td className="p-3 text-body">{row.optionA}</td>
                          <td className="p-3 text-body">{row.optionB}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Mermaid diagram */}
            {selectedTopic.mermaidDiagram && (
              <div className="space-y-2">
                <div className="text-base font-semibold text-ink ">
                  Diagram
                </div>
                <MermaidViewer chart={selectedTopic.mermaidDiagram} />
              </div>
            )}

            {/* Interview Q&A Section */}
            <div className="space-y-3 pt-3 border-t border-line">
              <div className="text-base font-semibold text-ink  flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-accent-soft" />
                Interview questions
              </div>
              {selectedTopic.interviewQuestions.map((iq, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-panel border border-line space-y-2 text-sm">
                  <div className="font-semibold text-ink">
                    {iq.question}
                  </div>
                  <div className="text-body leading-relaxed pl-3 border-l-2 border-line-accent">
                    {iq.answer}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: Graded SQL practice */}
      {activeTab === "sql" && <SqlPractice />}

      {/* VIEW 2: SQL vs NoSQL Decision Matrix */}
      {activeTab === "matrix" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-panel border border-line text-sm text-body leading-relaxed">
            <strong className="text-accent-soft">What interviewers look for: </strong>
            During system design rounds, never say &quot;I prefer SQL&quot; or &quot;NoSQL is faster&quot;. Justify your choice through access patterns, read vs. write ratios, ACID isolation requirements, and scaling topologies.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DB_DECISION_MATRIX.map((item, idx) => (
              <div key={idx} className="p-5 rounded-xl bg-panel border border-line space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded bg-accent/10 border border-line-accent text-accent-soft font-mono text-xs font-bold">
                    {item.recommendedDB}
                  </span>
                </div>

                <div>
                  <div className="text-xs font-medium text-subtle">Good for</div>
                  <div className="text-base font-semibold text-ink mt-0.5">{item.useCase}</div>
                </div>

                <div className="text-sm leading-6 text-body bg-sunken p-3 rounded-lg border border-line/80 space-y-1">
                  <div className="font-semibold text-ink">Why it fits</div>
                  <div>{item.rationale}</div>
                </div>

                <div className="text-sm leading-6 text-body bg-danger-bg p-3 rounded-lg border border-danger-line space-y-1">
                  <div className="font-semibold text-danger">Avoid it when</div>
                  <div>{item.avoidWhen}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
