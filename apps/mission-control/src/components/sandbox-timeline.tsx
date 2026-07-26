"use client";

import { useState, useCallback } from "react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { apiFetch } from "@/lib/api-client";
import { showSuccess, showError } from "@/lib/toast";
import type { StoredSnapshot, SandboxProvider } from "@/lib/types";
import { Camera, History, Rocket, Zap, GitBranch, FlaskConical, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SandboxTimelineProps {
  agentId: string;
  conversationId: string;
  snapshots: StoredSnapshot[];
  sandboxId: string;
  onRestored?: () => void;
}

export function SandboxTimeline({ agentId, conversationId, snapshots, sandboxId, onRestored }: SandboxTimelineProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [teleportOpen, setTeleportOpen] = useState<string | null>(null);

  const restore = useCallback(async (snapId: string, targetProvider?: SandboxProvider) => {
    setBusy(snapId);
    try {
      const res = await apiFetch("/api/exo/sandboxes/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId, sandboxId, snapshotId: snapId, provider: targetProvider }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showSuccess(targetProvider ? `Teleported to ${targetProvider}` : "Sandbox restored");
      onRestored?.();
    } catch (e) {
      showError(`Restore failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
      setTeleportOpen(null);
    }
  }, [agentId, sandboxId, onRestored]);

  const dryRun = useCallback(async (snapId: string) => {
    setBusy(snapId);
    try {
      // Fork the conversation, then restore in the fork — leaves source untouched
      const forkRes = await apiFetch("/api/exo/conversations/fork", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId, conversationId, upToInclusive: null }),
      });
      if (!forkRes.ok) throw new Error(`fork HTTP ${forkRes.status}`);
      const fork = await forkRes.json();
      const forkConvId = fork.conversation?.id;
      if (!forkConvId) throw new Error("fork returned no conversation id");
      const res = await apiFetch("/api/exo/sandboxes/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId, sandboxId, snapshotId: snapId }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showSuccess(`Dry-run ready in fork ${forkConvId.slice(0, 8)}`);
    } catch (e) {
      showError(`Dry-run failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  }, [agentId, conversationId, sandboxId]);

  if (snapshots.length === 0) {
    return (
      <div className="flex items-center justify-center h-24 text-xs text-muted-foreground border border-dashed rounded-md">
        No snapshots yet — snapshot the sandbox to create a restore point
      </div>
    );
  }

  return (
    <div className="relative pl-4">
      {/* Vertical spine */}
      <div className="absolute left-[7px] top-0 bottom-0 w-px bg-border/60" />
      <ol className="space-y-2">
        {snapshots.map((snap, i) => (
          <li key={snap.id} className="relative">
            <div className={cn(
              "absolute -left-[13px] top-1.5 h-3 w-3 rounded-full border-2 border-background",
              i === 0 ? "bg-success" : "bg-muted-foreground/40",
            )} />
            <div className="rounded-md border border-border/40 bg-card/60 p-2.5 glass">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Camera className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <span className="font-mono text-xs text-foreground truncate">{snap.id.slice(0, 12)}</span>
                    <Badge variant="outline" className="h-4 px-1.5 text-[10px] font-mono">{snap.kind}</Badge>
                    {i === 0 && <Badge className="h-4 px-1.5 text-[10px] bg-success/20 text-success border-success/30">latest</Badge>}
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {new Date(snap.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                <Button
                  size="sm" variant="outline" className="h-6 px-2 text-xs"
                  onClick={() => restore(snap.id)}
                  disabled={busy === snap.id}
                >
                  {busy === snap.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Rocket className="h-3 w-3" />}
                  Restore
                </Button>
                <Button
                  size="sm" variant="outline" className="h-6 px-2 text-xs"
                  onClick={() => dryRun(snap.id)}
                  disabled={busy === snap.id}
                  title="Fork the conversation and restore in the fork — source untouched"
                >
                  <FlaskConical className="h-3 w-3" />
                  Dry-run
                </Button>
                <div className="relative">
                  <Button
                    size="sm" variant="ghost" className="h-6 px-2 text-xs"
                    onClick={() => setTeleportOpen(teleportOpen === snap.id ? null : snap.id)}
                    disabled={busy === snap.id}
                    title="Restore on a different provider (cross-provider teleport)"
                  >
                    <Zap className="h-3 w-3" />
                    Teleport
                  </Button>
                  {teleportOpen === snap.id && (
                    <div className="absolute right-0 z-50 mt-1 w-44 rounded-md border bg-popover p-1 shadow-lg">
                      {(["Docker", "Daytona", "E2b", "LocalProcess"] as SandboxProvider[]).map((p) => (
                        <button
                          key={p}
                          onClick={() => restore(snap.id, p)}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-xs hover:bg-accent"
                        >
                          <GitBranch className="h-3 w-3" /> {p}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
