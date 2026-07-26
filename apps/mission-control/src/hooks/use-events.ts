"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { apiFetch } from "@/lib/api-client";
import type { ExoEvent, EventKind } from "@/lib/types";

interface UseEventsOptions {
  pollMs?: number;
  types?: EventKind[];
}

interface UseEventsResult {
  events: ExoEvent[];
  loading: boolean;
  error: string | null;
  live: boolean;
  paused: boolean;
  setPaused: (p: boolean) => void;
  refetch: () => Promise<void>;
}

export function useEvents(agentId: string, conversationId: string, opts: UseEventsOptions = {}): UseEventsResult {
  const [events, setEvents] = useState<ExoEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const afterRef = useRef<string | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const fetchInitial = useCallback(async () => {
    setLoading(true);
    try {
      const url = `/api/exo/events?agentId=${encodeURIComponent(agentId)}&conversationId=${encodeURIComponent(conversationId)}&limit=500`;
      const res = await apiFetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const evs: ExoEvent[] = data.events ?? [];
      setEvents(evs);
      afterRef.current = evs.length ? evs[evs.length - 1].id : null;
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [agentId, conversationId]);

  const pollTail = useCallback(async () => {
    if (paused) return;
    const after = afterRef.current;
    if (!after) return;
    try {
      const url = `/api/exo/events?agentId=${encodeURIComponent(agentId)}&conversationId=${encodeURIComponent(conversationId)}&afterExclusive=${encodeURIComponent(after)}&limit=100`;
      const res = await apiFetch(url);
      if (!res.ok) return;
      const data = await res.json();
      const newEvs: ExoEvent[] = data.events ?? [];
      if (newEvs.length > 0) {
        setEvents((cur) => {
          const filtered = optsRef.current.types
            ? newEvs.filter((e) => optsRef.current.types!.includes(e.data.type as EventKind))
            : newEvs;
          afterRef.current = newEvs[newEvs.length - 1].id;
          return [...cur, ...filtered];
        });
      }
    } catch {
      // silent — poll loop will retry
    }
  }, [agentId, conversationId, paused]);

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  useEffect(() => {
    if (paused) return;
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") pollTail();
    }, opts.pollMs ?? 2000);
    return () => clearInterval(interval);
  }, [pollTail, paused, opts.pollMs]);

  return {
    events,
    loading,
    error,
    live: !paused,
    paused,
    setPaused,
    refetch: fetchInitial,
  };
}
