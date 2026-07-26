"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useExoAgents, useSandboxes } from "@/hooks/use-exo";
import { SandboxTimeline } from "@/components/sandbox-timeline";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Boxes, Camera, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { showSuccess, showError } from "@/lib/toast";
import type { StoredSnapshot, StoredSandbox } from "@/lib/types";

export default function SandboxesPage() {
  const { agents, loading: agentsLoading } = useExoAgents();
  const [agentId, setAgentId] = useState<string | null>(null);
  const selectedAgent = agentId ?? agents[0]?.id ?? null;
  const { sandboxes, loading: sandboxesLoading, refetch } = useSandboxes(selectedAgent);
  const [selectedSandboxId, setSelectedSandboxId] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<StoredSnapshot[]>([]);
  const [snapLoading, setSnapLoading] = useState(false);

  // Group sandboxes by conversationId (StoredSandbox.ownerId scope varies; we show all for the agent)
  const selectedSandbox = useMemo(
    () => sandboxes.find((s) => s.id === selectedSandboxId) ?? sandboxes[0] ?? null,
    [sandboxes, selectedSandboxId],
  );

  const loadSnapshots = useCallback(async (sb: StoredSandbox | null) => {
    if (!sb) { setSnapshots([]); return; }
    setSnapLoading(true);
    try {
      // ownerId is the conversation id when scope is Conversation; for Agent scope, list all convos' snapshots
      const res = await apiFetch(`/api/exo/snapshots?agentId=${encodeURIComponent(sb.ownerId)}&conversationId=${encodeURIComponent(sb.ownerId)}`);
      if (res.ok) {
        const data = await res.json();
        setSnapshots(data.snapshots ?? []);
      } else {
        setSnapshots([]);
      }
    } catch {
      setSnapshots([]);
    } finally {
      setSnapLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSnapshots(selectedSandbox ?? null);
  }, [selectedSandbox, loadSnapshots]);

  const snapshot = useCallback(async () => {
    if (!selectedSandbox) return;
    try {
      const res = await apiFetch("/api/exo/snapshots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sandboxId: selectedSandbox.id }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showSuccess("Snapshot created");
      loadSnapshots(selectedSandbox);
      refetch();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      showError(`Snapshot failed: ${msg}`);
    }
  }, [selectedSandbox, loadSnapshots, refetch]);

  if (agentsLoading || sandboxesLoading) {
    return (
      <div className="p-6 space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      <header className="flex items-center gap-3 border-b border-border/40 px-4 py-2.5">
        <Boxes className="h-4 w-4 text-muted-foreground" />
        <h1 className="text-sm font-semibold">Sandboxes</h1>
        <div className="ml-auto flex items-center gap-2">
          <Select value={selectedAgent ?? undefined} onValueChange={setAgentId}>
            <SelectTrigger className="h-8 w-48 text-xs"><SelectValue placeholder="Agent" /></SelectTrigger>
            <SelectContent>
              {agents.map((a) => <SelectItem key={a.id} value={a.id} className="text-xs">{a.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {selectedSandbox && (
            <button
              onClick={snapshot}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Camera className="h-3.5 w-3.5" /> Snapshot
            </button>
          )}
        </div>
      </header>

      <div className="grid flex-1 grid-cols-[280px_1fr] overflow-hidden">
        <aside className="overflow-y-auto border-r border-border/40">
          {sandboxes.length === 0 ? (
            <div className="p-4 text-xs text-muted-foreground">
              No sandboxes for this agent. Run <code>pnpm seed:demo</code> to load demo data.
            </div>
          ) : (
            sandboxes.map((sb) => (
              <button
                key={sb.id}
                onClick={() => setSelectedSandboxId(sb.id)}
                className={`flex w-full flex-col gap-1 border-b border-border/30 px-3 py-2.5 text-left text-xs hover:bg-accent/40 ${selectedSandbox?.id === sb.id ? "bg-accent/60" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] truncate">{sb.id.slice(0, 12)}</span>
                  <Badge variant="outline" className="text-[10px] h-4 px-1">{sb.provider}</Badge>
                </div>
                <div className="text-muted-foreground truncate">{sb.image}</div>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  <span>{sb.scope}</span>
                  {sb.latestSnapshotId && <span>· 1+ snapshot</span>}
                  {sb.runningHandle && <span className="text-emerald-500">● running</span>}
                </div>
              </button>
            ))
          )}
        </aside>

        <section className="overflow-y-auto p-4">
          {selectedSandbox ? (
            snapLoading ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading snapshots…</div>
            ) : (
              <SandboxTimeline
                agentId={selectedSandbox.ownerId}
                conversationId={selectedSandbox.ownerId}
                snapshots={snapshots}
                sandboxId={selectedSandbox.id}
                onRestored={() => { loadSnapshots(selectedSandbox); refetch(); }}
              />
            )
          ) : (
            <div className="text-sm text-muted-foreground">Select a sandbox to view its snapshot timeline.</div>
          )}
        </section>
      </div>
    </div>
  );
}
