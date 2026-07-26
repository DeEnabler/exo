"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useEvents } from "@/hooks/use-events";
import { ExoEvent, EventKind } from "@/lib/types";
import { EventRow } from "./event-row";
import { ScrubBar } from "./scrub-bar";
import { Button } from "./ui/button";
import { apiFetch } from "@/lib/api-client";
import { showSuccess, showError } from "@/lib/toast";
import { GitBranch, Pause, Play, Filter, X } from "lucide-react";
import { cn } from "@/lib/utils";

const ALL_TYPES: EventKind[] = [
  "conversation_created", "conversation_forked", "session_started", "session_ended",
  "turn_started", "turn_ended", "messages", "tool_requested", "tool_result",
  "artifact_written", "sandbox_created", "sandbox_started", "sandbox_snapshotted",
  "sandbox_process_started", "sandbox_process_state_updated", "sandbox_process_event",
  "error", "custom",
];

interface EventStreamProps {
  agentId: string;
  conversationId: string;
}

export function EventStream({ agentId, conversationId }: EventStreamProps) {
  const router = useRouter();
  const [typeFilter, setTypeFilter] = useState<Set<EventKind>>(new Set());
  const [cursor, setCursor] = useState<number | null>(null);
  const [forking, setForking] = useState(false);

  const { events, loading, error, live, paused, setPaused } = useEvents(agentId, conversationId, {
    types: typeFilter.size > 0 ? Array.from(typeFilter) : undefined,
  });

  const visible = useMemo(() => events, [events]);
  const atPoint = cursor !== null ? events[cursor] : events[events.length - 1];

  const forkFromHere = useCallback(async () => {
    if (!atPoint) return;
    setForking(true);
    try {
      const res = await apiFetch("/api/exo/conversations/fork", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId, conversationId, upToInclusive: atPoint.id }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      showSuccess(`Forked to ${data.conversation?.slug ?? "new conversation"}`);
      router.push(`/lineage?focus=${data.conversation?.id ?? ""}`);
    } catch (e) {
      showError(`Fork failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setForking(false);
    }
  }, [agentId, conversationId, atPoint, router]);

  const toggleFilter = (t: EventKind) => {
    setTypeFilter((cur) => {
      const next = new Set(cur);
      if (next.has(t)) next.delete(t); else next.add(t);
      return next;
    });
  };

  if (loading) {
    return <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">Loading event stream…</div>;
  }
  if (error) {
    return <div className="flex items-center justify-center h-32 text-sm text-destructive">Error: {error}</div>;
  }

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/40 px-3 py-2">
        <Button
          size="sm"
          variant={live ? "default" : "outline"}
          onClick={() => { setPaused(!paused); setCursor(null); }}
          aria-label={live ? "Pause stream" : "Resume live stream"}
        >
          {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          {live ? <span className="ml-1.5 flex items-center gap-1">Live <span className="h-1.5 w-1.5 rounded-full bg-primary-foreground animate-pulse-live" /></span> : "Paused"}
        </Button>

        <div className="flex items-center gap-1.5 ml-2">
          <Filter className="h-3.5 w-3.5 text-muted-foreground" />
          <div className="flex flex-wrap gap-1">
            {typeFilter.size > 0 && (
              <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setTypeFilter(new Set())}>
                Clear <X className="ml-1 h-3 w-3" />
              </Button>
            )}
            {ALL_TYPES.filter((t) => typeFilter.has(t)).map((t) => (
              <Button key={t} size="sm" variant="secondary" className="h-6 px-2 text-xs" onClick={() => toggleFilter(t)}>
                {t.replace(/_/g, " ")} <X className="ml-1 h-3 w-3" />
              </Button>
            ))}
          </div>
          <details className="relative">
            <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground list-none">+ filter</summary>
            <div className="absolute z-50 mt-1 w-56 max-h-72 overflow-y-auto rounded-md border bg-popover p-1 shadow-lg">
              {ALL_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => toggleFilter(t)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded px-2 py-1 text-xs hover:bg-accent",
                    typeFilter.has(t) && "bg-accent/50",
                  )}
                >
                  <span className={cn("h-2 w-2 rounded-full", typeFilter.has(t) ? "bg-primary" : "bg-muted-foreground/30")} />
                  {t.replace(/_/g, " ")}
                </button>
              ))}
            </div>
          </details>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={forkFromHere}
            disabled={!atPoint || forking}
            title="Fork this conversation from the selected event (time-travel)"
          >
            <GitBranch className="mr-1.5 h-3.5 w-3.5" />
            {forking ? "Forking…" : "Fork from here"}
          </Button>
        </div>
      </div>

      <ScrubBar
        events={events}
        cursor={cursor}
        onScrub={setCursor}
        markers={events.filter((e) => e.data.type === "conversation_forked")}
      />

      {/* Event list */}
      <div className="flex-1 overflow-y-auto font-mono text-xs">
        {visible.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-muted-foreground">No events yet</div>
        ) : (
          visible.map((e, i) => (
            <EventRow key={e.id} event={e} index={i} highlighted={cursor === i} />
          ))
        )}
      </div>
    </div>
  );
}
