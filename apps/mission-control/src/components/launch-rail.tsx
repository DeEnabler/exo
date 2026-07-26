"use client";

import { useState, useCallback } from "react";
import { Rocket, Loader2, Square, FlaskConical, Eye, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tip";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api-client";
import { showSuccess, showError } from "@/lib/toast";

interface LaunchRailProps {
  taskId: string;
  agentId?: string;
  isRunning: boolean;
  disabled?: boolean;
  /** Autonomy gate: if false, clicking shows "request approval" instead of running */
  canLaunchDirect?: boolean;
  onStop?: () => void;
  onLaunched?: (runId: string) => void;
  size?: "sm" | "md";
}

export function LaunchRail({
  taskId,
  agentId,
  isRunning,
  disabled = false,
  canLaunchDirect = true,
  onStop,
  onLaunched,
  size = "sm",
}: LaunchRailProps) {
  const [dryRun, setDryRun] = useState(false);
  const [streamOpen, setStreamOpen] = useState(false);
  const [launching, setLaunching] = useState(false);

  const iconSize = size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5";
  const btnSize = size === "sm" ? "h-6 w-6" : "h-7 w-7";

  const launch = useCallback(async () => {
    if (isRunning || disabled || launching) return;
    if (!canLaunchDirect) {
      showError("Autonomy gate: this task needs approval first. Open the Approvals page.");
      return;
    }
    setLaunching(true);
    try {
      const body: Record<string, unknown> = { taskId, source: "manual" };
      if (dryRun) body.dryRun = true;
      if (agentId) body.agentId = agentId;
      const res = await apiFetch(`/api/tasks/${encodeURIComponent(taskId)}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.pendingDecision) {
          showError("Pending decision — answer the decision first");
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      showSuccess(dryRun ? "Dry-run launched (forked conversation)" : "Task launched");
      onLaunched?.(data.runId ?? "");
      if (dryRun) setStreamOpen(true);
    } catch (e) {
      showError(`Launch failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLaunching(false);
    }
  }, [taskId, agentId, dryRun, isRunning, disabled, launching, canLaunchDirect, onLaunched]);

  const showStop = (isRunning || launching) && onStop;

  return (
    <div className="flex items-center gap-1">
      <Tip content={dryRun ? "Dry-run mode: forks then runs" : "Toggle dry-run (fork + run, source untouched)"}>
        <Button
          variant="ghost"
          size="icon"
          className={cn(btnSize, "rounded-full", dryRun ? "text-info bg-info/10" : "text-muted-foreground hover:text-info")}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); e.preventDefault(); setDryRun((v) => !v); }}
          disabled={isRunning || disabled}
          aria-pressed={dryRun}
          aria-label="Toggle dry-run"
        >
          <FlaskConical className={iconSize} />
        </Button>
      </Tip>

      {showStop ? (
        <Tip content="Stop run">
          <Button
            variant="ghost"
            size="icon"
            className={cn(btnSize, "rounded-full text-red-500 hover:text-red-600 hover:bg-red-500/10")}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); onStop?.(); }}
          >
            <Square className={cn(iconSize, "fill-current")} />
          </Button>
        </Tip>
      ) : (
        <Tip content={canLaunchDirect ? (dryRun ? "Dry-run launch" : "Launch task") : "Approval required"}>
          <Button
            variant="ghost"
            size="icon"
            className={cn(btnSize, "rounded-full", canLaunchDirect ? "text-muted-foreground hover:text-green-500 hover:bg-green-500/10" : "text-warning")}
            disabled={disabled || isRunning || launching || !canLaunchDirect}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); launch(); }}
          >
            {launching ? <Loader2 className={cn(iconSize, "animate-spin")} /> : <Rocket className={iconSize} />}
          </Button>
        </Tip>
      )}

      {dryRun && <Badge className="bg-info/20 text-info border-info/30 text-[10px] h-5">dry-run</Badge>}
      {!canLaunchDirect && <Badge className="bg-warning/20 text-warning border-warning/30 text-[10px] h-5">approval</Badge>}

      {streamOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setStreamOpen(false)}>
          <div className="w-full max-w-2xl rounded-lg border bg-card shadow-2xl glass-strong" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-2 border-b">
              <div className="flex items-center gap-2 text-sm font-medium"><Eye className="h-4 w-4" /> Dry-run stream — {taskId.slice(0, 8)}</div>
              <Button size="sm" variant="ghost" onClick={() => setStreamOpen(false)}><X className="h-4 w-4" /></Button>
            </div>
            <div className="p-4 max-h-96 overflow-y-auto font-mono text-xs">
              <div className="text-muted-foreground">Dry-run executes in a forked conversation. View the live event stream at:</div>
              <div className="mt-2 text-info">/events?agent=<span className="text-foreground">{agentId ?? "auto"}</span>&amp;conv=<span className="text-foreground">fork-id</span></div>
              <div className="mt-3 text-muted-foreground italic">Stream chunks (FirstChunk / Chunk / ToolCall / ToolResult / Completed) will render here when EXO_HTTP_URL is set and exoharness streams.</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
