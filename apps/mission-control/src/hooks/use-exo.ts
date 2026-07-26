"use client";

import { useState, useEffect, useCallback } from "react";
import { apiFetch } from "@/lib/api-client";
import type { StoredSandbox, StoredSnapshot, ExoAgentRecord, ConversationRecord } from "@/lib/types";

export function useExoAgents() {
  const [agents, setAgents] = useState<ExoAgentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      const res = await apiFetch("/api/exo/agents");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setAgents(data.agents ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refetch(); }, [refetch]);
  return { agents, loading, error, refetch };
}

export function useConversations(agentId: string | null) {
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!agentId) { setConversations([]); setLoading(false); return; }
    try {
      const res = await apiFetch(`/api/exo/conversations?agentId=${encodeURIComponent(agentId)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setConversations(data.conversations ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => { refetch(); }, [refetch]);
  return { conversations, loading, error, refetch };
}

export function useSandboxes(agentId: string | null) {
  const [sandboxes, setSandboxes] = useState<StoredSandbox[]>([]);
  const [snapshots, setSnapshots] = useState<Record<string, StoredSnapshot[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!agentId) { setSandboxes([]); setLoading(false); return; }
    try {
      const res = await apiFetch(`/api/exo/sandboxes?agentId=${encodeURIComponent(agentId)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSandboxes(data.sandboxes ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => { refetch(); }, [refetch]);

  const loadSnapshots = useCallback(async (conversationId: string) => {
    if (!agentId) return;
    try {
      const res = await apiFetch(`/api/exo/snapshots?agentId=${encodeURIComponent(agentId)}&conversationId=${encodeURIComponent(conversationId)}`);
      if (!res.ok) return;
      const data = await res.json();
      setSnapshots((cur) => ({ ...cur, [conversationId]: data.snapshots ?? [] }));
    } catch {
      // silent
    }
  }, [agentId]);

  return { sandboxes, snapshots, loading, error, refetch, loadSnapshots };
}

export function useLineage() {
  const [graph, setGraph] = useState<import("@/lib/types").LineageGraph>({ nodes: [], edges: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      const res = await apiFetch("/api/exo/lineage");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setGraph({ nodes: data.nodes ?? [], edges: data.edges ?? [] });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refetch(); }, [refetch]);
  return { graph, loading, error, refetch };
}

export function useExoAgentConfig(agentId: string | null) {
  const [config, setConfig] = useState<import("@/lib/types").ExoAgentConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!agentId) { setConfig(null); setLoading(false); return; }
    try {
      const res = await apiFetch(`/api/exo/agents/${encodeURIComponent(agentId)}/config`);
      if (!res.ok) { setConfig(null); setLoading(false); return; }
      const data = await res.json();
      setConfig(data.config ?? null);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => { refetch(); }, [refetch]);
  return { config, setConfig, loading, error, refetch };
}

export function useAgentTools(agentId: string | null) {
  const [tools, setTools] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!agentId) { setTools([]); setLoading(false); return; }
    try {
      const res = await apiFetch(`/api/exo/agents/${encodeURIComponent(agentId)}/tools`);
      if (!res.ok) { setTools([]); return; }
      const data = await res.json();
      setTools(data.tools ?? []);
    } catch {
      setTools([]);
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => { refetch(); }, [refetch]);
  return { tools, loading, refetch };
}

export function useExoStatus() {
  const [live, setLive] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/exo/status")
      .then((r) => r.json())
      .then((d) => { if (!cancelled) { setLive(!!d.live); setLoaded(true); } })
      .catch(() => { if (!cancelled) setLoaded(true); });
    return () => { cancelled = true; };
  }, []);
  return { live, loaded };
}
