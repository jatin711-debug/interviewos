"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  Edit3,
  Flame,
  HelpCircle,
  MessagesSquare,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { InterviewTimer } from "@/components/InterviewTimer";
import { SENIOR_GRILL_PROMPTS, type GrillPrompt } from "@/data/behavioral-prompts";
import type { StarStory } from "@/lib/storage";
import { apiFetch } from "@/lib/local-api";

const CATEGORIES: StarStory["category"][] = [
  "Architecture",
  "Trade-off",
  "Outage",
  "Leadership",
  "Conflict",
  "Tight Deadline",
];

const EMPTY_DRAFT: Partial<StarStory> = {
  title: "",
  category: "Architecture",
  company: "",
  situation: "",
  task: "",
  action: "",
  result: "",
  metrics: "",
  tags: [],
};

const card = "rounded-2xl border border-[#29363c] bg-[#141e23]";
const field =
  "w-full rounded-xl border border-[#2d3e3a] bg-[#0e161a] px-3 py-2.5 text-sm text-[#e4efe8] outline-none placeholder:text-[#657b73] focus:border-[#94b767]";

export default function InterviewPrepPage() {
  const [tab, setTab] = useState<"grill" | "vault">("grill");
  const [starStories, setStarStories] = useState<StarStory[]>([]);
  const [promptCategory, setPromptCategory] = useState<StarStory["category"] | "All">("All");
  const [activePromptId, setActivePromptId] = useState(SENIOR_GRILL_PROMPTS[0].id);
  const [revealedProbes, setRevealedProbes] = useState<number>(0);

  // Vault state
  const [vaultQuery, setVaultQuery] = useState("");
  const [vaultCategory, setVaultCategory] = useState<StarStory["category"] | "All">("All");
  const [isEditing, setIsEditing] = useState(false);
  const [editingStory, setEditingStory] = useState<Partial<StarStory>>(EMPTY_DRAFT);
  const [formError, setFormError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchStarStories = () => {
    apiFetch("/api/star")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setStarStories(data);
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetchStarStories();
  }, []);

  const filteredPrompts = useMemo(
    () =>
      promptCategory === "All"
        ? SENIOR_GRILL_PROMPTS
        : SENIOR_GRILL_PROMPTS.filter((p) => p.category === promptCategory),
    [promptCategory],
  );

  const activePrompt: GrillPrompt =
    filteredPrompts.find((p) => p.id === activePromptId) || filteredPrompts[0] || SENIOR_GRILL_PROMPTS[0];

  const matchingStories = useMemo(
    () => starStories.filter((s) => s.category === activePrompt.category),
    [starStories, activePrompt.category],
  );

  const filteredStories = useMemo(() => {
    const q = vaultQuery.trim().toLowerCase();
    return starStories.filter((s) => {
      if (vaultCategory !== "All" && s.category !== vaultCategory) return false;
      if (!q) return true;
      return `${s.title} ${s.company} ${s.category} ${s.situation} ${s.action} ${s.result} ${s.metrics}`
        .toLowerCase()
        .includes(q);
    });
  }, [starStories, vaultQuery, vaultCategory]);

  function pickRandomPrompt() {
    const others = filteredPrompts.filter((p) => p.id !== activePrompt.id);
    const pool = others.length ? others : filteredPrompts;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next) {
      setActivePromptId(next.id);
      setRevealedProbes(0);
    }
  }

  function startNewStory(defaultCat: StarStory["category"] = "Architecture") {
    setFormError("");
    setEditingStory({ ...EMPTY_DRAFT, category: defaultCat });
    setIsEditing(true);
    setTab("vault");
  }

  function startEditStory(story: StarStory) {
    setFormError("");
    setEditingStory({ ...story });
    setIsEditing(true);
    setTab("vault");
  }

  const handleSaveStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStory.title?.trim() || !editingStory.situation?.trim() || !editingStory.action?.trim()) {
      setFormError("Please fill in Story Title, Situation, and Action before saving.");
      return;
    }
    setFormError("");
    try {
      const res = await apiFetch("/api/star", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingStory),
      });
      if (!res.ok) throw new Error("Save failed");
      setIsEditing(false);
      setEditingStory(EMPTY_DRAFT);
      fetchStarStories();
      window.dispatchEvent(new CustomEvent("interviewos:state-updated"));
    } catch {
      setFormError("Could not save story. Please try again.");
    }
  };

  const handleDeleteStory = async (id: string) => {
    try {
      await apiFetch(`/api/star?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      setConfirmDeleteId(null);
      fetchStarStories();
      window.dispatchEvent(new CustomEvent("interviewos:state-updated"));
    } catch {
      setFormError("Failed to delete story.");
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 px-4 pb-12 pt-6 sm:px-7 lg:px-10 lg:pt-9 animate-fadeIn">
      <div className="flex items-center gap-2 text-xs text-[#758890]">
        <span>YOUR LEARNING</span>
        <span className="text-[#52636b]">/</span>
        <span className="font-medium text-[#b2c0bf]">Behavioral grill &amp; STAR vault</span>
      </div>

      {/* Hero Header */}
      <header className="relative overflow-hidden rounded-[22px] border border-[#35483b] bg-[#1a2921] p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#a5d47b]/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#b6dca0]">
              <Sparkles className="h-4 w-4" /> 4+ YoE Senior Behavioral Studio
            </div>
            <h1 className="text-3xl font-semibold tracking-[-0.04em] text-[#f3f8f2] sm:text-4xl">
              Grill-Me &amp; STAR Vault<span className="text-[#c9f27b]">.</span>
            </h1>
            <p className="mt-3 text-sm leading-6 text-[#b4c6b7]">
              Senior rounds probe trade-offs, ambiguity, and incident ownership with rapid follow-ups. Rehearse against a 3-minute timer and build a crisp library of quantified STAR stories.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                onClick={() => setTab("grill")}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  tab === "grill"
                    ? "bg-[#c9f27b] text-[#172418] hover:bg-[#dcffa1]"
                    : "border border-[#526855] bg-[#1d2c22] text-[#e0eee0] hover:bg-[#283c2b]"
                }`}
              >
                <Flame className="h-4 w-4" /> Senior Grill Simulator ({SENIOR_GRILL_PROMPTS.length})
              </button>
              <button
                onClick={() => setTab("vault")}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  tab === "vault"
                    ? "bg-[#c9f27b] text-[#172418] hover:bg-[#dcffa1]"
                    : "border border-[#526855] bg-[#1d2c22] text-[#e0eee0] hover:bg-[#283c2b]"
                }`}
              >
                <BookMarked className="h-4 w-4" /> STAR Story Vault ({starStories.length})
              </button>
            </div>
          </div>
          <div className="shrink-0"><InterviewTimer initialMinutes={3} label="STAR rehearsal timer" /></div>
        </div>
      </header>

      {/* TAB 1: SENIOR GRILL SIMULATOR */}
      {tab === "grill" && (
        <div className="grid items-start gap-5 xl:grid-cols-[310px_minmax(0,1fr)]">
          {/* Prompt List */}
          <aside className={`${card} p-4`} aria-label="Grill question list">
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-sm font-semibold text-[#eef6ef]">4+ YoE Questions</h2>
              <button
                onClick={pickRandomPrompt}
                className="inline-flex items-center gap-1 rounded-lg border border-[#3a4f44] px-2.5 py-1 text-xs font-semibold text-[#c9f27b] hover:bg-[#223424]"
              >
                <RefreshCw className="h-3 w-3" /> Random
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 border-b border-[#253336] pb-3">
              {(["All", ...CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setPromptCategory(cat);
                    setRevealedProbes(0);
                  }}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    promptCategory === cat
                      ? "bg-[#c9f27b] font-semibold text-[#172418]"
                      : "bg-[#10181d] text-[#8fa49a] hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="mt-3 max-h-[540px] space-y-1.5 overflow-y-auto">
              {filteredPrompts.map((p, i) => {
                const selected = p.id === activePrompt.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setActivePromptId(p.id);
                      setRevealedProbes(0);
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                      selected
                        ? "bg-[#253528] text-[#e5fad0] ring-1 ring-[#6d8f5c]/60"
                        : "text-[#b6c7bf] hover:bg-[#1a262b]"
                    }`}
                  >
                    <span className="mt-0.5 font-mono text-[10px] text-[#7e9888]">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block text-xs font-medium leading-5">{p.question}</span>
                      <span className="mt-1 block text-[10px] text-[#7c9289]">{p.category}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Grill Stage */}
          <main className="min-w-0 space-y-5">
            <section className={`${card} p-6 sm:p-7`}>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-md bg-[#263826] px-2.5 py-0.5 font-semibold text-[#c9f27b]">{activePrompt.category}</span>
                <span className="text-[#849990]">Signal tested: {activePrompt.signalTested}</span>
              </div>
              <h2 className="mt-4 text-xl font-semibold leading-8 tracking-tight text-[#f3f8f2] sm:text-2xl">
                &ldquo;{activePrompt.question}&rdquo;
              </h2>
              <div className="mt-5 rounded-xl border border-[#3a4f3a] bg-[#18261e] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#b6dca0]">What separates a 4+ YoE answer</p>
                <p className="mt-1.5 text-sm leading-6 text-[#d4e7cb]">{activePrompt.seniorBar}</p>
              </div>

              {/* Follow-up Grill Probes */}
              <div className="mt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-[#eef6ef]">
                      <HelpCircle className="h-4 w-4 text-[#e7cb88]" /> Interviewer follow-up probes ({revealedProbes}/
                      {activePrompt.followUpProbes.length})
                    </h3>
                    <p className="mt-0.5 text-xs text-[#849990]">
                      Deliver your 2-minute STAR answer out loud first, then reveal probes one by one.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {revealedProbes < activePrompt.followUpProbes.length ? (
                      <button
                        onClick={() => setRevealedProbes((n) => n + 1)}
                        className="rounded-xl bg-[#c9f27b] px-3.5 py-1.5 text-xs font-semibold text-[#172418] hover:bg-[#dcffa1]"
                      >
                        Grill me (probe {revealedProbes + 1})
                      </button>
                    ) : (
                      <button
                        onClick={pickRandomPrompt}
                        className="rounded-xl bg-[#c9f27b] px-3.5 py-1.5 text-xs font-semibold text-[#172418] hover:bg-[#dcffa1]"
                      >
                        Next random question →
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 space-y-2.5">
                  {activePrompt.followUpProbes.map((probe, idx) => {
                    const shown = idx < revealedProbes;
                    return shown ? (
                      <div key={idx} className="rounded-xl border border-[#4c3e2a] bg-[#211d15] p-4 text-sm text-[#f0dcb5]">
                        <span className="font-mono text-xs font-bold text-[#f0cb82]">PROBE {idx + 1}: </span>
                        {probe}
                      </div>
                    ) : (
                      <button
                        key={idx}
                        onClick={() => setRevealedProbes(idx + 1)}
                        className="flex w-full items-center justify-between rounded-xl border border-dashed border-[#2f413c] bg-[#10181d] px-4 py-3 text-left text-xs text-[#7e948b] hover:border-[#557063] hover:text-[#d5e3dc]"
                      >
                        <span>Follow-up probe #{idx + 1} (hidden until you finish speaking)</span>
                        <span className="font-semibold text-[#c9e9a8]">Reveal</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Linked STAR Stories for this category */}
            <section className={`${card} p-5 sm:p-6`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#eef6ef]">
                    Your matching {activePrompt.category} stories ({matchingStories.length})
                  </h3>
                  <p className="mt-0.5 text-xs text-[#849990]">
                    Aim to have 1–2 battle-tested STAR stories ready for each of the 6 senior categories.
                  </p>
                </div>
                <button
                  onClick={() => startNewStory(activePrompt.category)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#4f6950] bg-[#1c2b21] px-3.5 py-2 text-xs font-semibold text-[#d7f5b1] hover:bg-[#263a2b]"
                >
                  <Plus className="h-3.5 w-3.5" /> Draft {activePrompt.category} story
                </button>
              </div>

              {matchingStories.length > 0 ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {matchingStories.map((story) => (
                    <div key={story.id} className="rounded-xl border border-[#263536] bg-[#10181d] p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#eef6ef]">{story.title}</p>
                          {story.company && <p className="text-xs text-[#7f968b]">{story.company}</p>}
                        </div>
                        <button
                          onClick={() => startEditStory(story)}
                          className="rounded-lg p-1.5 text-[#8ca299] hover:bg-[#1c2a29] hover:text-[#c9f27b]"
                          aria-label={`Edit ${story.title}`}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {story.metrics && (
                        <p className="mt-2 inline-flex items-center gap-1 rounded-md bg-[#223422] px-2 py-0.5 text-[11px] font-semibold text-[#c9f27b]">
                          <CheckCircle2 className="h-3 w-3" /> {story.metrics}
                        </p>
                      )}
                      <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#9eb2a8]">{story.action}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#7e948b]">
                  No stories saved under <span className="text-[#c9e9a8]">{activePrompt.category}</span> yet. Draft one so you have concrete metrics on tap.
                </p>
              )}
            </section>
          </main>
        </div>
      )}

      {/* TAB 2: STAR STORY VAULT */}
      {tab === "vault" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <label className="relative min-w-[220px] flex-1 max-w-md">
                <span className="sr-only">Search STAR stories</span>
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6f857c]" />
                <input
                  value={vaultQuery}
                  onChange={(e) => setVaultQuery(e.target.value)}
                  placeholder="Search stories, companies, or metrics…"
                  className={`${field} pl-9`}
                />
              </label>
              <select
                value={vaultCategory}
                onChange={(e) => setVaultCategory(e.target.value as StarStory["category"] | "All")}
                className="rounded-xl border border-[#2d3e3a] bg-[#0e161a] px-3 py-2.5 text-sm text-[#e4efe8] outline-none focus:border-[#94b767]"
              >
                <option value="All">All categories ({starStories.length})</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => {
                setFormError("");
                if (isEditing) {
                  setIsEditing(false);
                  setEditingStory(EMPTY_DRAFT);
                } else {
                  setEditingStory(EMPTY_DRAFT);
                  setIsEditing(true);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#c9f27b] px-4 py-2.5 text-xs font-semibold text-[#172418] transition hover:bg-[#dcffa1]"
            >
              <Plus className="h-4 w-4" />
              {isEditing ? "Cancel" : "Add STAR Story"}
            </button>
          </div>

          {isEditing && (
            <form onSubmit={handleSaveStory} className={`${card} border-[#5d7d45] p-6 space-y-4 animate-fadeIn`}>
              <h3 className="text-base font-semibold text-[#f1f7f2]">
                {editingStory.id ? "Edit STAR Story" : "Create New STAR Story"}
              </h3>
              {formError && (
                <p role="alert" className="flex items-center gap-2 rounded-xl border border-amber-700/60 bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-200">
                  <AlertCircle className="h-4 w-4 shrink-0" /> {formError}
                </p>
              )}
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-[#9cb0a7]">Story Title *</label>
                  <input
                    type="text"
                    placeholder="e.g. Cutting P99 checkout latency by 45%"
                    value={editingStory.title || ""}
                    onChange={(e) => setEditingStory({ ...editingStory, title: e.target.value })}
                    className={field}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9cb0a7]">Category</label>
                  <select
                    value={editingStory.category || "Architecture"}
                    onChange={(e) => setEditingStory({ ...editingStory, category: e.target.value as StarStory["category"] })}
                    className={field}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9cb0a7]">Company / Project</label>
                  <input
                    type="text"
                    placeholder="e.g. Payments Platform"
                    value={editingStory.company || ""}
                    onChange={(e) => setEditingStory({ ...editingStory, company: e.target.value })}
                    className={field}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#c9f27b]">S — Situation *</label>
                  <textarea
                    rows={3}
                    placeholder="Context, scale, and why it mattered to the business…"
                    value={editingStory.situation || ""}
                    onChange={(e) => setEditingStory({ ...editingStory, situation: e.target.value })}
                    className={field}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#c9f27b]">T — Task</label>
                  <textarea
                    rows={3}
                    placeholder="Your specific ownership, constraints, and success criteria…"
                    value={editingStory.task || ""}
                    onChange={(e) => setEditingStory({ ...editingStory, task: e.target.value })}
                    className={field}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#c9f27b]">A — Action (focus on 'I', not 'we') *</label>
                  <textarea
                    rows={4}
                    placeholder="Technical trade-offs you drove, alternatives rejected, alignment…"
                    value={editingStory.action || ""}
                    onChange={(e) => setEditingStory({ ...editingStory, action: e.target.value })}
                    className={field}
                  />
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#c9f27b]">R — Result</label>
                    <textarea
                      rows={2}
                      placeholder="Outcome, rollout success, and what you learned…"
                      value={editingStory.result || ""}
                      onChange={(e) => setEditingStory({ ...editingStory, result: e.target.value })}
                      className={field}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#9cb0a7]">Headline Metrics</label>
                    <input
                      type="text"
                      placeholder="e.g. P99 420ms → 180ms, $120k/yr infra saved, 0 sev-1s"
                      value={editingStory.metrics || ""}
                      onChange={(e) => setEditingStory({ ...editingStory, metrics: e.target.value })}
                      className={field}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setEditingStory(EMPTY_DRAFT);
                    setFormError("");
                  }}
                  className="rounded-xl border border-[#344842] px-4 py-2 text-xs text-[#a6bbb1] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#c9f27b] px-5 py-2 text-xs font-semibold text-[#172418] hover:bg-[#dcffa1]"
                >
                  {editingStory.id ? "Update Story" : "Save Story"}
                </button>
              </div>
            </form>
          )}

          {filteredStories.length === 0 ? (
            <div className={`${card} flex flex-col items-center justify-center p-10 text-center`}>
              <MessagesSquare className="h-8 w-8 text-[#5d736a]" />
              <h3 className="mt-3 text-base font-semibold text-[#e6f0e9]">
                {starStories.length === 0 ? "Your STAR vault is empty" : "No stories match that filter"}
              </h3>
              <p className="mt-1 max-w-md text-xs leading-5 text-[#849990]">
                Write 6–8 crisp stories covering Architecture, Trade-offs, Outages, Leadership, and Conflict so you can adapt them to any behavioral prompt.
              </p>
              {starStories.length === 0 && (
                <button
                  onClick={() => startNewStory("Architecture")}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#c9f27b] px-4 py-2 text-xs font-semibold text-[#172418] hover:bg-[#dcffa1]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add your first story
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {filteredStories.map((story) => (
                <article key={story.id} className={`${card} flex flex-col p-5 sm:p-6`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md bg-[#263826] px-2 py-0.5 font-semibold text-[#c9f27b]">
                          {story.category}
                        </span>
                        {story.company && <span className="text-[#849990]">{story.company}</span>}
                      </div>
                      <h3 className="mt-2.5 text-base font-semibold text-[#f1f7f2]">{story.title}</h3>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => startEditStory(story)}
                        aria-label={`Edit ${story.title}`}
                        className="rounded-lg p-1.5 text-[#8ca299] hover:bg-[#1e2c2b] hover:text-[#c9f27b]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      {confirmDeleteId === story.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDeleteStory(story.id)}
                            className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
                          >
                            Delete
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg px-2 py-1 text-[11px] text-[#9cb0a7] hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(story.id)}
                          aria-label={`Delete ${story.title}`}
                          className="rounded-lg p-1.5 text-[#7e948b] hover:bg-rose-950/40 hover:text-rose-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {story.metrics && (
                    <div className="mt-3 rounded-lg border border-[#3a5239] bg-[#18261d] px-3 py-1.5 text-xs font-medium text-[#d7f5b1]">
                      Impact: {story.metrics}
                    </div>
                  )}

                  <dl className="mt-4 space-y-2.5 text-xs leading-5">
                    <div>
                      <dt className="font-semibold text-[#9fc594]">Situation</dt>
                      <dd className="mt-0.5 text-[#c0d1c8]">{story.situation}</dd>
                    </div>
                    {story.task && (
                      <div>
                        <dt className="font-semibold text-[#9fc594]">Task</dt>
                        <dd className="mt-0.5 text-[#c0d1c8]">{story.task}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="font-semibold text-[#9fc594]">Action</dt>
                      <dd className="mt-0.5 text-[#c0d1c8]">{story.action}</dd>
                    </div>
                    {story.result && (
                      <div>
                        <dt className="font-semibold text-[#9fc594]">Result</dt>
                        <dd className="mt-0.5 text-[#c0d1c8]">{story.result}</dd>
                      </div>
                    )}
                  </dl>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
