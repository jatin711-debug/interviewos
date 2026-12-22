"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Code2, FileText, GripVertical } from "lucide-react";

interface ResizableSplitPaneProps {
  left: React.ReactNode;
  right: React.ReactNode;
  /** Default left-pane percentage (25–70). */
  defaultRatio?: number;
  minLeftPct?: number;
  maxLeftPct?: number;
  storageKey?: string;
  /** Container height classes on desktop (lg+). */
  desktopHeightClass?: string;
  leftLabel?: string;
  rightLabel?: string;
}

export function ResizableSplitPane({
  left,
  right,
  defaultRatio = 44,
  minLeftPct = 28,
  maxLeftPct = 66,
  storageKey = "interviewos:ui:split-ratio",
  desktopHeightClass = "lg:h-[calc(100vh-8.5rem)] lg:min-h-[600px]",
  leftLabel = "Problem",
  rightLabel = "Code",
}: ResizableSplitPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(defaultRatio);
  const [dragging, setDragging] = useState(false);
  const [mobilePane, setMobilePane] = useState<"left" | "right" | "both">("both");

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(storageKey));
      if (Number.isFinite(saved) && saved >= minLeftPct && saved <= maxLeftPct) {
        setRatio(saved);
      }
    } catch {
      /* ignore */
    }
  }, [storageKey, minLeftPct, maxLeftPct]);

  const persistRatio = useCallback(
    (next: number) => {
      try {
        localStorage.setItem(storageKey, String(Math.round(next * 10) / 10));
      } catch {
        /* ignore */
      }
    },
    [storageKey],
  );

  const clamp = useCallback(
    (val: number) => Math.min(maxLeftPct, Math.max(minLeftPct, val)),
    [minLeftPct, maxLeftPct],
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = clamp(((e.clientX - rect.left) / rect.width) * 100);
    setRatio(pct);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    persistRatio(ratio);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 8 : 3;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      const next = clamp(ratio - step);
      setRatio(next);
      persistRatio(next);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = clamp(ratio + step);
      setRatio(next);
      persistRatio(next);
    } else if (e.key === "Home") {
      e.preventDefault();
      setRatio(defaultRatio);
      persistRatio(defaultRatio);
    }
  };

  return (
    <div className="min-w-0">
      {/* Compact view switcher for screens narrower than lg */}
      <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[#29363c] bg-[#121b20] p-1 lg:hidden">
        <button
          onClick={() => setMobilePane("left")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            mobilePane === "left" ? "bg-[#243627] text-[#d8f7b5]" : "text-[#8ca299] hover:text-white"
          }`}
        >
          <FileText className="h-3.5 w-3.5" /> {leftLabel}
        </button>
        <button
          onClick={() => setMobilePane("right")}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            mobilePane === "right" ? "bg-[#243627] text-[#d8f7b5]" : "text-[#8ca299] hover:text-white"
          }`}
        >
          <Code2 className="h-3.5 w-3.5" /> {rightLabel}
        </button>
        <button
          onClick={() => setMobilePane("both")}
          className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
            mobilePane === "both" ? "bg-[#243627] text-[#d8f7b5]" : "text-[#8ca299] hover:text-white"
          }`}
        >
          Stack
        </button>
      </div>

      {/* Resizable split container */}
      <div
        ref={containerRef}
        className={`flex min-w-0 flex-col gap-4 lg:flex-row lg:gap-0 ${desktopHeightClass} ${
          dragging ? "select-none" : ""
        }`}
      >
        <div
          style={{ ["--split-left" as string]: `${ratio}%` }}
          className={`min-w-0 lg:h-full lg:w-[var(--split-left)] lg:shrink-0 ${
            mobilePane === "right" ? "hidden lg:block" : "block"
          }`}
        >
          {left}
        </div>

        {/* Desktop Drag Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize problem and editor panes"
          aria-valuemin={minLeftPct}
          aria-valuemax={maxLeftPct}
          aria-valuenow={Math.round(ratio)}
          tabIndex={0}
          title="Drag to resize · Double-click to reset"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={() => {
            setRatio(defaultRatio);
            persistRatio(defaultRatio);
          }}
          onKeyDown={onKeyDown}
          className={`group hidden w-4 shrink-0 cursor-col-resize items-center justify-center lg:flex ${
            dragging ? "text-[#c9f27b]" : "text-[#4e645e]"
          }`}
        >
          <div
            className={`flex h-16 w-1.5 items-center justify-center rounded-full transition-all duration-150 ${
              dragging
                ? "h-28 w-1.5 bg-[#c9f27b] shadow-[0_0_12px_rgba(201,242,123,0.4)]"
                : "bg-[#263439] group-hover:h-24 group-hover:bg-[#7ea65f]"
            }`}
          >
            <GripVertical className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
          </div>
        </div>

        <div
          className={`min-w-0 flex-1 ${
            mobilePane === "left" ? "hidden lg:block" : "block"
          } ${mobilePane === "right" ? "h-[78dvh] min-h-[520px]" : "h-[76vh] min-h-[540px]"} lg:h-full lg:min-h-0`}
        >
          {right}
        </div>
      </div>
    </div>
  );
}
