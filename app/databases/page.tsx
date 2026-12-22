"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { DB_TOPICS, DB_DECISION_MATRIX } from "@/data/databases";
import { TopicView } from "@/components/TopicView";
import { rich } from "@/components/RichText";
import {
  Table,
  HardDrive,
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
    if (tab !== "topics") url.searchParams.delete("topic");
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

      {/* VIEW 1: Topics */}
      {activeTab === "topics" && (
        <TopicView topics={DB_TOPICS} param="topic" label="Topics">{topic => <>
          <section className="rounded-2xl border border-line bg-panel p-6">
            <h3 className="mb-3 text-base font-semibold text-ink">The details</h3>
              <ul className="max-w-3xl space-y-3 text-[15px] leading-7 text-body">
                {topic.deepDive.map((item, i) => {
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
          </section>
          {topic.tradeOffTable && topic.tradeOffTable.length > 0 && (
            <section className="rounded-2xl border border-line bg-panel p-6">
              <h3 className="mb-3 text-base font-semibold text-ink">Trade-offs</h3>
                <div className="border border-line rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-panel border-b border-line text-subtle">
                      <tr>
                        <th className="p-3">Aspect</th>
                        <th className="p-3">Option A</th>
                        <th className="p-3">Option B</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line bg-sunken">
                      {topic.tradeOffTable!.map((row, idx) => (
                        <tr key={idx} className="hover:bg-panel">
                          <td className="p-3 font-semibold text-ink">
                            {rich(row.dimension)}
                          </td>
                          <td className="p-3 text-body">{rich(row.optionA)}</td>
                          <td className="p-3 text-body">{rich(row.optionB)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
            </section>
          )}
        </>}</TopicView>
      )}

      {/* VIEW 3: Graded SQL practice */}
      {activeTab === "sql" && <SqlPractice />}

      {/* VIEW 2: SQL vs NoSQL Decision Matrix */}
      {activeTab === "matrix" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-panel border border-line text-sm text-body leading-relaxed">
            <strong className="text-accent-soft">What interviewers look for: </strong>
            a reason, not a preference. Start from how the data will be read and written, how much of each there is, which updates must succeed or fail together, and how the data will grow. Then name the database.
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
                  <div>{rich(item.rationale)}</div>
                </div>

                <div className="text-sm leading-6 text-body bg-danger-bg p-3 rounded-lg border border-danger-line space-y-1">
                  <div className="font-semibold text-danger">Avoid it when</div>
                  <div>{rich(item.avoidWhen)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
