import type { StarStory } from "@/lib/storage";

export interface GrillPrompt {
  id: string;
  category: StarStory["category"];
  question: string;
  signalTested: string;
  seniorBar: string;
  followUpProbes: string[];
}

/**
 * Curated behavioral & technical-depth grill questions calibrated for engineers
 * with 4+ years of industry experience (SDE-2 / Senior / Tech Lead bar).
 */
export const SENIOR_GRILL_PROMPTS: GrillPrompt[] = [
  {
    id: "grill-arch-1",
    category: "Architecture",
    question: "Tell me about the most complex technical system or migration you designed and drove end-to-end.",
    signalTested: "System ownership, ambiguity navigation, non-functional requirements",
    seniorBar: "Articulate constraints, alternatives rejected, rollout/rollback plan, and measurable business/latency impact — not just what libraries you used.",
    followUpProbes: [
      "What alternative architecture did you seriously consider, and what concrete evidence made you reject it?",
      "If traffic grew 10x tomorrow, which exact component of your design breaks first?",
      "What part of that design do you regret or would you build differently today?",
    ],
  },
  {
    id: "grill-arch-2",
    category: "Architecture",
    question: "Describe a time you inherited a messy legacy service and had to modernize or stabilize it without halting product features.",
    signalTested: "Pragmatism, incremental refactoring (Strangler Fig), risk management",
    seniorBar: "Show how you built observability/tests first, sequenced changes safely, and won buy-in from product stakeholders.",
    followUpProbes: [
      "How did you prove the refactored path matched legacy behavior before cutting traffic over?",
      "How did you convince product/leadership to fund tech-debt work alongside roadmap features?",
      "What metrics proved the system was measurably healthier afterward?",
    ],
  },
  {
    id: "grill-tradeoff-1",
    category: "Trade-off",
    question: "Tell me about a time you intentionally shipped a suboptimal or 'scrappy' technical solution to hit a critical business outcome.",
    signalTested: "Engineering judgment, calculated tech debt, ROI thinking",
    seniorBar: "Show explicit risk bounding (what could go wrong, guardrails added) and how/when you paid down or retired the debt.",
    followUpProbes: [
      "How did you make sure that shortcut didn't turn into permanent architecture?",
      "Who disagreed with cutting scope, and how did you align them?",
      "What specific trigger would have made you refuse to take that shortcut?",
    ],
  },
  {
    id: "grill-tradeoff-2",
    category: "Trade-off",
    question: "Tell me about a technical decision you advocated for that turned out to be wrong.",
    signalTested: "Ego-free ownership, data-driven course correction, maturity",
    seniorBar: "Avoid humble-brags. Own a genuine misjudgment, explain how you detected it early, how you fixed it, and what changed in your process.",
    followUpProbes: [
      "What early warning sign did you miss at the time?",
      "How did you communicate the reversal to your team and stakeholders?",
      "What guardrail did you put in place so your team wouldn't repeat the same mistake?",
    ],
  },
  {
    id: "grill-outage-1",
    category: "Outage",
    question: "Walk me through the highest-severity production incident you owned from detection through postmortem.",
    signalTested: "Calm under pressure, triage discipline, systemic root-cause prevention",
    seniorBar: "Emphasize mitigation before deep root-causing, clear incident comms, and blameless systemic fixes (not just 'be more careful').",
    followUpProbes: [
      "Why didn't your existing alerts or staging tests catch this before customers noticed?",
      "What was your first priority — fixing the bug or restoring service — and how did you roll back?",
      "Which postmortem action item actually got completed and prevented a recurrence?",
    ],
  },
  {
    id: "grill-outage-2",
    category: "Outage",
    question: "Describe a subtle performance bottleneck or concurrency/data-corruption bug you tracked down in production.",
    signalTested: "Debugging rigor, profiling, systems depth",
    seniorBar: "Walk through hypotheses eliminated using metrics/profiles/traces rather than guessing.",
    followUpProbes: [
      "What false hypothesis cost you the most time, and what data finally disproved it?",
      "How did you reproduce it safely without impacting live traffic?",
      "What observability did you add afterward so this class of bug is visible in seconds?",
    ],
  },
  {
    id: "grill-conflict-1",
    category: "Conflict",
    question: "Tell me about a strong technical disagreement you had with a senior/staff engineer or tech lead.",
    signalTested: "Disagree-and-commit, persuasion via data/RFCs, psychological safety",
    seniorBar: "Demonstrate understanding of the other person's constraints, objective comparison criteria (benchmarks/POCs), and constructive resolution.",
    followUpProbes: [
      "What was the strongest argument on the other side?",
      "How did you prevent the debate from stalling the team or becoming personal?",
      "If they had overridden you, how would you have handled execution?",
    ],
  },
  {
    id: "grill-conflict-2",
    category: "Conflict",
    question: "Describe a time you pushed back on a product manager or executive request because it was technically risky or misaligned.",
    signalTested: "Cross-functional influence, translating technical risk into business terms",
    seniorBar: "Show you didn't just say 'no' — you offered concrete options with cost/risk trade-offs in user/business language.",
    followUpProbes: [
      "How did you frame the technical risk so a non-engineer immediately grasped the stakes?",
      "What alternative proposal did you bring to the table?",
      "What happened to your working relationship with that stakeholder afterward?",
    ],
  },
  {
    id: "grill-leadership-1",
    category: "Leadership",
    question: "Tell me about a time you led an ambiguous, cross-team initiative where you had no formal authority over the other engineers.",
    signalTested: "Influence without authority, alignment, senior scope",
    seniorBar: "Detail how you wrote the RFC/contract, resolved competing team priorities, and kept execution unblocked.",
    followUpProbes: [
      "How did you get a team with a full roadmap to prioritize your dependency?",
      "Where did ownership boundaries get blurry, and how did you clarify them?",
      "What would have failed if you hadn't stepped up to coordinate?",
    ],
  },
  {
    id: "grill-leadership-2",
    category: "Leadership",
    question: "Describe a time you mentored or leveled up a teammate — or raised the engineering bar for your whole team.",
    signalTested: "Force multiplication, code review culture, coaching vs doing it yourself",
    seniorBar: "Show lasting behavioral/team-level improvement (e.g., review standards, design doc template, onboarding) rather than fixing one PR.",
    followUpProbes: [
      "How did you balance letting them struggle to learn versus protecting delivery timelines?",
      "How did you give them tough feedback without demotivating them?",
      "What concrete sign showed they were operating more independently afterward?",
    ],
  },
  {
    id: "grill-deadline-1",
    category: "Tight Deadline",
    question: "Tell me about a project that was clearly going to miss its deadline. How did you spot it and what did you do?",
    signalTested: "Proactive risk escalation, ruthless scoping, execution ownership",
    seniorBar: "Highlight early escalation (not the night before), cutting non-essential scope with stakeholder agreement, and protecting quality.",
    followUpProbes: [
      "What metric or milestone alerted you that the schedule was slipping?",
      "What specifically did you cut or defer, and how did you negotiate that?",
      "Did you ask teammates to work overtime, or how did you avoid burnout?",
    ],
  },
  {
    id: "grill-deadline-2",
    category: "Tight Deadline",
    question: "Describe a time requirements changed drastically mid-project when you were already deep into implementation.",
    signalTested: "Adaptability, modular design, calm re-planning",
    seniorBar: "Explain how you assessed sunk cost objectively, communicated schedule impact transparently, and pivoted cleanly.",
    followUpProbes: [
      "How much work did you have to throw away, and how did you handle team morale?",
      "Did you push back on the scope change or ask why it couldn't wait for phase 2?",
      "What architectural boundary made the pivot easier (or harder)?",
    ],
  },
];
