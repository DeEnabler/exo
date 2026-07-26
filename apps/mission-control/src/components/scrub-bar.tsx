"use client";

import { useMemo } from "react";
import type { ExoEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GitBranch } from "lucide-react";

interface ScrubBarProps {
  events: ExoEvent[];
  cursor: number | null;
  onScrub: (index: number | null) => void;
  markers?: ExoEvent[];
}

export function ScrubBar({ events, cursor, onScrub, markers = [] }: ScrubBarProps) {
  const forkMarkerIdxs = useMemo(() => {
    const set = new Set<number>();
    for (const m of markers) {
      const idx = events.findIndex((e) => e.id === m.id);
      if (idx >= 0) set.add(idx);
    }
    return set;
  }, [events, markers]);

  if (events.length === 0) return null;

  return (
    <div className="relative h-6 border-b border-border/40 bg-muted/30">
      <input
        type="range"
        min={0}
        max={events.length - 1}
        value={cursor === null ? events.length - 1 : cursor}
        onChange={(e) => onScrub(Number(e.target.value))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        aria-label="Event stream scrub bar"
      />
      <div className="absolute inset-0 flex items-center px-2 pointer-events-none">
        <div className="relative w-full h-1 rounded-full bg-border/60">
          <div
            className="absolute top-0 h-full rounded-full bg-primary"
            style={{ width: `${((cursor === null ? events.length - 1 : cursor) / Math.max(1, events.length - 1)) * 100}%` }}
          />
          {Array.from(forkMarkerIdxs).map((idx) => (
            <div
              key={idx}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
              style={{ left: `${(idx / Math.max(1, events.length - 1)) * 100}%` }}
            >
              <GitBranch className="h-3 w-3 text-info" />
            </div>
          ))}
        </div>
      </div>
      <div className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground tabular-nums pointer-events-none">
        {cursor === null ? `${events.length} (live)` : `${cursor + 1} / ${events.length}`}
      </div>
    </div>
  );
}
