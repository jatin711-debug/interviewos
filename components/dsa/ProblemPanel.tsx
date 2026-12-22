"use client";

import { useState, type ReactNode } from "react";
import { AlertTriangle, Check, CheckCircle2, Copy, Eye, EyeOff, Lightbulb, Lock, Sparkles, Target } from "lucide-react";
import { CodeView } from "@/components/CodeView";
import { rich } from "@/components/RichText";
import type { DSAProblem } from "@/data/dsa/types";
import { TOPIC_GUIDES } from "@/data/dsa-curriculum";
import { PATTERN_PLAYBOOK_MAP } from "@/data/dsa-patterns";
import { LessonLinks } from "./LessonLinks";

export type ProblemTab = "problem" | "intuition" | "solution";
const TABS: ReadonlyArray<readonly [ProblemTab, string]> = [
  ["problem", "Problem"],
  ["intuition", "Hints & pattern"],
  ["solution", "Solution"],
];
const difficultyBadge: Record<string, string> = {
  Easy: "border-emerald-700/50 bg-emerald-950/35 text-emerald-300",
  Medium: "border-amber-700/50 bg-amber-950/35 text-amber-300",
  Hard: "border-rose-700/50 bg-rose-950/35 text-rose-300",
};

interface ProblemPanelProps {
  problem: DSAProblem;
  solved: boolean;
  /** Hides category badge & related lesson links to prevent pattern spoilers (Mock, Review, Blind Mode). */
  hideCategory?: boolean;
  lockedTabs?: ProblemTab[];
  lockedReason?: string;
  status?: ReactNode;
  /** Stretch to fill parent height (used inside ResizableSplitPane). */
  fill?: boolean;
  children?: ReactNode;
}

export function ProblemPanel({
  problem,
  solved,
  hideCategory = false,
  lockedTabs = [],
  lockedReason = "Hidden for now",
  status,
  fill = false,
  children,
}: ProblemPanelProps) {
  const [chosen, setChosen] = useState<ProblemTab>("problem");
  const [hintLevel, setHintLevel] = useState(0);
  const tab = lockedTabs.includes(chosen) ? "problem" : chosen;
  const playbook = PATTERN_PLAYBOOK_MAP[problem.category];

  return (
    <section
      className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#29363c] bg-[#141e23] shadow-lg shadow-black/20 ${
        fill ? "lg:h-full" : ""
      }`}
      aria-label="Problem details"
    >
      <div className="shrink-0 border-b border-[#253238] bg-[#152025] px-5 py-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {hideCategory ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#4a624a] bg-[#1d2b1f] px-2 py-0.5 font-medium text-[#c9f27b]">
              <EyeOff className="h-3 w-3" /> Pattern hidden
            </span>
          ) : (
            <span className="rounded-md bg-[#243628] px-2.5 py-0.5 font-medium text-[#c9eea5]">{problem.category}</span>
          )}
          <span className={`rounded-md border px-2 py-0.5 font-medium ${difficultyBadge[problem.difficulty]}`}>
            {problem.difficulty}
          </span>
          <span className="font-mono text-[11px] text-[#788f86]">L{problem.level}</span>
          {solved && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#c9f27b]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#c9f27b]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Solved
            </span>
          )}
        </div>
        <h2 className="mt-2.5 text-xl font-bold tracking-tight text-[#f3f8f2]">{problem.title}</h2>
        {status && <div className="mt-1 text-xs text-[#8ca299]">{status}</div>}
        {!hideCategory && <LessonLinks topic={problem.category} className="mt-2.5" />}
      </div>

      <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#253238] bg-[#10181d] px-3" role="tablist" aria-label="Problem information">
        {TABS.map(([value, label]) => {
          const locked = lockedTabs.includes(value);
          return (
            <button
              key={value}
              role="tab"
              aria-selected={tab === value}
              aria-disabled={locked}
              disabled={locked}
              title={locked ? lockedReason : undefined}
              onClick={() => setChosen(value)}
              className={`flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-semibold tracking-wide transition ${
                tab === value
                  ? "border-[#c9f27b] text-[#e5fad0]"
                  : "border-transparent text-[#8ba097] hover:text-white"
              } disabled:cursor-not-allowed disabled:text-[#51635c] disabled:hover:text-[#51635c]`}
            >
              {locked && <Lock className="h-3 w-3" />}
              {label}
              {value === "intuition" && !locked && hintLevel > 0 && (
                <span className="rounded-full bg-[#243627] px-1.5 py-0.2 font-mono text-[10px] text-[#c9f27b]">
                  {hintLevel}/4
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div
        className={`overflow-y-auto p-5 text-[14px] leading-6 text-[#c9d8d1] ${
          fill ? "min-h-0 flex-1 max-h-[65vh] lg:max-h-none" : "max-h-[650px]"
        }`}
      >
        {tab === "problem" && (
          <div className="space-y-5 animate-fadeIn">
            <p className="whitespace-pre-line">{rich(problem.description)}</p>
            <div>
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8fa99b]">Examples</h3>
              <div className="space-y-2.5">
                {problem.examples.map((example, i) => (
                  <div key={i} className="rounded-xl border border-[#233236] bg-[#0d1419] p-3.5 font-mono text-xs leading-6">
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#5f7770]">
                      Example {i + 1}
                    </div>
                    <div>
                      <span className="text-[#728880]">Input: </span>
                      <span className="break-words text-[#dcebe2]">{example.input}</span>
                    </div>
                    <div>
                      <span className="text-[#728880]">Output: </span>
                      <span className="break-words text-[#c9f27b]">{example.output}</span>
                    </div>
                    {example.explanation && (
                      <p className="mt-1.5 border-t border-[#1c282c] pt-1.5 font-sans text-xs text-[#95aaa1]">
                        {rich(example.explanation)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8fa99b]">Constraints</h3>
              <ul className="space-y-1.5 pl-1 font-mono text-xs text-[#9cb0a7]">
                {problem.constraints.map((constraint, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#6d8f5c]" />
                    <span>{constraint}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {tab === "intuition" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2f4238] bg-[#101a1b] p-3.5">
              <div>
                <p className="text-xs font-semibold text-[#e6f1e8]">Progressive hints ({hintLevel}/4 unlocked)</p>
                <p className="mt-0.5 text-[11px] text-[#849990]">
                  Reveal one tier at a time so you train pattern recognition instead of jumping straight to code.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {hintLevel < 4 && (
                  <button
                    onClick={() => setHintLevel((n) => Math.min(4, n + 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#c9f27b] px-3 py-1.5 text-xs font-semibold text-[#172418] transition hover:bg-[#dcffa1]"
                  >
                    <Lightbulb className="h-3.5 w-3.5" /> Reveal hint {hintLevel + 1}
                  </button>
                )}
                {hintLevel < 4 ? (
                  <button
                    onClick={() => setHintLevel(4)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#344940] px-2.5 py-1.5 text-xs text-[#b5cabd] hover:bg-[#1c2b24]"
                  >
                    <Eye className="h-3.5 w-3.5" /> All
                  </button>
                ) : (
                  <button
                    onClick={() => setHintLevel(0)}
                    className="rounded-lg border border-[#344940] px-2.5 py-1.5 text-xs text-[#9db1a8] hover:bg-[#1c2b24]"
                  >
                    Hide hints
                  </button>
                )}
              </div>
            </div>

            {/* Step 1: Complexity & Constraint Clue */}
            <HintBlock
              step={1}
              title="Target complexity & constraint clue"
              unlocked={hintLevel >= 1}
              onUnlock={() => setHintLevel(1)}
            >
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border border-[#263536] bg-[#0e161a] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#7e958b]">Target Time</p>
                  <p className="mt-1 font-mono text-xs text-[#c9f27b]">{problem.timeComplexity}</p>
                </div>
                <div className="rounded-lg border border-[#263536] bg-[#0e161a] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#7e958b]">Target Space</p>
                  <p className="mt-1 font-mono text-xs text-[#bfe3cb]">{problem.spaceComplexity}</p>
                </div>
              </div>
            </HintBlock>

            {/* Step 2: Pattern & Signals */}
            <HintBlock
              step={2}
              title="Pattern & recognition signals"
              unlocked={hintLevel >= 2}
              onUnlock={() => setHintLevel(2)}
            >
              <div className="space-y-3">
                <p className="text-xs">
                  <span className="rounded-md bg-[#26372c] px-2 py-0.5 font-semibold text-[#c9f27b]">{problem.category}</span>
                </p>
                <ul className="list-disc space-y-1 pl-5 text-xs leading-5 text-[#c5d4cd]">
                  {problem.patternIntuition.recognitionTriggers.map((x, i) => (
                    <li key={i}>{rich(x)}</li>
                  ))}
                </ul>
                {playbook && (
                  <p className="rounded-lg border border-[#4c3e2a] bg-[#211d15] p-2.5 text-xs leading-5 text-[#e6d1a8]">
                    <strong className="text-[#f0cb82]">Watch out: </strong>
                    {playbook.notThisWhen}
                  </p>
                )}
              </div>
            </HintBlock>

            {/* Step 3: Core Approach & Pitfalls */}
            <HintBlock
              step={3}
              title="Core invariant & edge-case pitfalls"
              unlocked={hintLevel >= 3}
              onUnlock={() => setHintLevel(3)}
            >
              <div className="space-y-3">
                <div className="rounded-xl border border-[#3d543c] bg-[#19281f] p-3.5 text-xs leading-5 text-[#d7ecc6]">
                  <p className="flex items-center gap-1.5 font-semibold text-[#c9f27b]">
                    <Sparkles className="h-3.5 w-3.5" /> The idea
                  </p>
                  <p className="mt-1.5">{rich(problem.patternIntuition.ruleOfThumb)}</p>
                </div>
                {problem.patternIntuition.commonPitfalls.length > 0 && (
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#f0cb82]">
                      <AlertTriangle className="h-3.5 w-3.5" /> Common pitfalls
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[#b3c5bc]">
                      {problem.patternIntuition.commonPitfalls.map((x, i) => (
                        <li key={i}>{rich(x)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {TOPIC_GUIDES[problem.category] && (
                  <div className="rounded-lg border border-[#2a3b37] bg-[#0f171b] p-3 text-xs">
                    <p className="flex items-center gap-1.5 font-semibold text-[#dcebe0]">
                      <Target className="h-3.5 w-3.5 text-[#c9f27b]" /> Interview checkpoint
                    </p>
                    <p className="mt-1 text-[#9cb0a7]">{TOPIC_GUIDES[problem.category].checkpoint}</p>
                  </div>
                )}
              </div>
            </HintBlock>

            {/* Step 4: Skeleton Template */}
            <HintBlock
              step={4}
              title="Pattern skeleton template"
              unlocked={hintLevel >= 4}
              onUnlock={() => setHintLevel(4)}
            >
              <div className="overflow-hidden rounded-xl border border-[#263536]">
                <div style={{ height: Math.min(260, Math.max(110, problem.patternIntuition.templateSnippet.split("\n").length * 22 + 28)) }}>
                  <CodeView code={problem.patternIntuition.templateSnippet} language="python" label={`${problem.title} template`} />
                </div>
              </div>
            </HintBlock>
          </div>
        )}

        {tab === "solution" && <SolutionTab problem={problem} />}
      </div>
      {children}
    </section>
  );
}

function HintBlock({
  step,
  title,
  unlocked,
  onUnlock,
  children,
}: {
  step: number;
  title: string;
  unlocked: boolean;
  onUnlock: () => void;
  children: ReactNode;
}) {
  if (!unlocked) {
    return (
      <button
        onClick={onUnlock}
        className="flex w-full items-center justify-between rounded-xl border border-dashed border-[#30433d] bg-[#10181d] px-4 py-3 text-left transition hover:border-[#6c8f5c] hover:bg-[#17231e]"
      >
        <span className="flex items-center gap-2.5 text-xs font-medium text-[#9eb2a8]">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#22322b] font-mono text-[10px] font-bold text-[#c9f27b]">
            {step}
          </span>
          {title}
        </span>
        <span className="text-[11px] font-semibold text-[#c9e9a8]">Click to reveal</span>
      </button>
    );
  }
  return (
    <div className="rounded-xl border border-[#2c3f39] bg-[#10181d] p-4">
      <p className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#e6f1e8]">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#283c2b] font-mono text-[10px] font-bold text-[#c9f27b]">
          {step}
        </span>
        {title}
      </p>
      {children}
    </div>
  );
}

/** The worked solution: the idea in words, the cost, then highlighted code you can copy. */
function SolutionTab({ problem }: { problem: DSAProblem }) {
  const [copied, setCopied] = useState(false);
  const lines = problem.solutionCode.trimEnd().split("\n").length;
  return (
    <div className="space-y-4">
      <p className="text-xs text-[#8ea49a]">Try explaining your approach, invariant, and edge cases out loud before reading the code.</p>
      <div className="rounded-xl border border-[#3a4f3a] bg-[#18261e] p-4">
        <h3 className="text-sm font-semibold text-[#d7f5b1]">The approach in one line</h3>
        <p className="mt-1.5 text-sm leading-6 text-[#dce9df]">{rich(problem.patternIntuition.ruleOfThumb)}</p>
        {problem.patternIntuition.commonPitfalls.length > 0 && (
          <>
            <h4 className="mt-3 text-[11px] font-bold uppercase tracking-wider text-[#9bb89b]">Watch out for</h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-5 text-[#c3d5c9]">
              {problem.patternIntuition.commonPitfalls.map((pitfall, i) => (
                <li key={i}>{rich(pitfall)}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-[#253437] bg-[#0e161a] p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#7a9087]">TIME</p>
          <p className="mt-1 font-mono text-xs text-[#c9f27b]">{problem.timeComplexity}</p>
        </div>
        <div className="rounded-xl border border-[#253437] bg-[#0e161a] p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#7a9087]">SPACE</p>
          <p className="mt-1 font-mono text-xs text-[#bfe3cb]">{problem.spaceComplexity}</p>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-[#29363c]">
        <div className="flex items-center justify-between border-b border-[#29363c] bg-[#0e161a] px-3.5 py-2">
          <p className="text-xs font-semibold text-[#d5e3dc]">Solution code</p>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(problem.solutionCode);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              } catch {
                /* clipboard unavailable */
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#344842] px-2.5 py-1 text-xs text-[#c5d7ce] hover:bg-[#1c2b26]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#c9f27b]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <div style={{ height: Math.min(560, lines * 21 + 32) }}>
          <CodeView code={problem.solutionCode} language="python" label={`${problem.title} solution`} />
        </div>
      </div>
    </div>
  );
}
