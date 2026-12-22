"use client";

import React, { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Clock } from "lucide-react";

interface InterviewTimerProps {
  initialMinutes?: number;
  label?: string;
}

const PRESETS = [25, 35, 45] as const;

export function InterviewTimer({ initialMinutes = 35, label = "Timer" }: InterviewTimerProps) {
  const [durationMinutes, setDurationMinutes] = useState(initialMinutes);
  const totalSeconds = durationMinutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (!isActive) return;
    if (secondsLeft <= 0) {
      setIsActive(false);
      return;
    }
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive, secondsLeft]);

  const toggle = () => setIsActive((v) => !v);
  const reset = (mins = durationMinutes) => {
    setIsActive(false);
    setDurationMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const percentRemaining = totalSeconds > 0 ? (secondsLeft / totalSeconds) * 100 : 0;
  const isCritical = secondsLeft > 0 && secondsLeft < 60;
  const isUrgent = secondsLeft > 0 && secondsLeft < 300;
  const isFinished = secondsLeft === 0;

  return (
    <div className="inline-flex items-center gap-2.5 rounded-xl border border-[#2a393c] bg-[#10181d] px-3 py-1.5 font-mono text-xs shadow-sm">
      <div className="flex items-center gap-1.5 text-[#889e95]">
        <Clock
          className={`h-3.5 w-3.5 ${
            isFinished
              ? "text-rose-400"
              : isActive
                ? isUrgent
                  ? "animate-pulse text-amber-400"
                  : "text-[#c9f27b]"
                : "text-[#71887f]"
          }`}
        />
        <span className="hidden font-sans text-[11px] font-medium text-[#9cb0a7] sm:inline">{label}</span>
      </div>

      <div
        className={`min-w-[46px] text-center text-sm font-semibold tabular-nums tracking-wider ${
          isFinished || isCritical
            ? "text-rose-400"
            : isUrgent
              ? "text-amber-300"
              : isActive
                ? "text-[#e4fad0]"
                : "text-[#eef5ef]"
        }`}
      >
        {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
      </div>

      <div className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-[#223033] md:block">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isFinished || isCritical ? "bg-rose-400" : isUrgent ? "bg-amber-400" : "bg-[#c9f27b]"
          }`}
          style={{ width: `${percentRemaining}%` }}
        />
      </div>

      <div className="hidden items-center gap-0.5 border-l border-[#223035] pl-2 xl:flex">
        {PRESETS.map((mins) => (
          <button
            key={mins}
            onClick={() => reset(mins)}
            title={`Set timer to ${mins} minutes`}
            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition ${
              durationMinutes === mins
                ? "bg-[#243627] text-[#c9f27b]"
                : "text-[#748b82] hover:bg-[#1a252a] hover:text-[#dceae2]"
            }`}
          >
            {mins}m
          </button>
        ))}
      </div>

      <div className="flex items-center gap-0.5 border-l border-[#223035] pl-1.5">
        <button
          onClick={toggle}
          aria-label={isActive ? "Pause timer" : "Start timer"}
          title={isActive ? "Pause timer" : "Start timer"}
          className="rounded-md p-1 text-[#c9f27b] transition hover:bg-[#1d2b24]"
        >
          {isActive ? <Pause className="h-3.5 w-3.5 text-amber-300" /> : <Play className="h-3.5 w-3.5 fill-current" />}
        </button>
        <button
          onClick={() => reset()}
          aria-label="Reset timer"
          title="Reset timer"
          className="rounded-md p-1 text-[#82978e] transition hover:bg-[#1a262b] hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
