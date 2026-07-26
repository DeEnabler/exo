"use client";

import { useState, useMemo, useCallback } from "react";
import { useDecisions } from "@/hooks/use-data";
import { useFieldTasks, useExecuteTask } from "@/hooks/use-field-ops";
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { apiFetch } from "@/lib/api-client";
import { showSuccess, showError } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Check, X, FlaskConical, Loader2, GitBranch, AlertCircle, Rocket } from "lucide-react";

interface ApprovalItem {
  id: string;
  source: "decision" | "field-ops" | "exo-tool";
  requester: string;
  title: string;
  context: string;
  options: string[];
  dryRun: boolean;
}

export function ApprovalQueue() {
  const { decisions, update: updateDecision } = useDecisions();
  const { tasks: fieldTasks, refetch: refetchFieldTasks } = useFieldTasks();
  const executeTask = useExecuteTask();
  const [busy, setBusy] = useState<string | null>(null);

  const pendingDecisions = useMemo(() => decisions.filter((d) => d.status === "pending"), [decisions]);
  const pendingFieldTasks = useMemo(
    () => fieldTasks.filter((t) => t.status === "pending-approval"),
    [fieldTasks],
  );

  const items: ApprovalItem[] = useMemo(() => [
    ...pendingDecisions.map((d) => ({
      id: d.id,
      source: "decision" as const,
      requester: d.requestedBy,
      title: d.question,
      context: d.context,
      options: d.options.length > 0 ? d.options : ["approve", "reject"],
      dryRun: false,
    })),
    ...pendingFieldTasks.map((t) => ({
      id: t.id,
      source: "field-ops" as const,
      requester: t.assignedTo ?? "system",
      title: t.title,
      context: t.description,
      options: ["approve", "reject"],
      dryRun: true,
    })),
  ], [pendingDecisions, pendingFieldTasks]);

  const handleDecision = useCallback(async (id: string, answer: string) => {
    setBusy(id);
    try {
      await updateDecision(id, { status: "answered", answer, answeredAt: new Date().toISOString() });
      showSuccess(`Decision answered: ${answer}`);
    } catch (e) {
      showError(`Failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  }, [updateDecision]);

  const handleFieldTask = useCallback(async (id: string, approve: boolean, dryRun: boolean) => {
    setBusy(id);
    try {
      if (approve) {
        if (dryRun) {
          await executeTask.execute(id, undefined, true);
        } else {
          // Use the batch approve endpoint
          const res = await apiFetch(`/api/field-ops/batch`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "approve", taskIds: [id], actor: "me" }),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          showSuccess("Task approved — will execute");
          refetchFieldTasks();
        }
      } else {
        const res = await apiFetch(`/api/field-ops/batch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reject", taskIds: [id], actor: "me", rejectionFeedback: "Rejected via approval queue" }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        showSuccess("Task rejected");
        refetchFieldTasks();
      }
    } catch (e) {
      showError(`Failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  }, [executeTask, refetchFieldTasks]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Approval Queue</h2>
        <div className="flex gap-2 text-xs">
          <Badge variant="outline">{pendingDecisions.length} decisions</Badge>
          <Badge variant="outline">{pendingFieldTasks.length} field tasks</Badge>
        </div>
      </div>

      {items.length === 0 ? (
        <Card className="glass p-8 text-center text-sm text-muted-foreground">
          <Check className="h-6 w-6 mx-auto mb-2 text-success" />
          No pending approvals — agents are operating within autonomy limits
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <Card key={`${item.source}:${item.id}`} className="glass p-3">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {item.source === "exo-tool" ? <GitBranch className="h-3 w-3 mr-1" /> : item.source === "field-ops" ? <Rocket className="h-3 w-3 mr-1" /> : <AlertCircle className="h-3 w-3 mr-1" />}
                      {item.source}
                    </Badge>
                    <span className="text-xs text-muted-foreground">from {item.requester}</span>
                    {item.dryRun && <Badge className="bg-info/20 text-info border-info/30 text-[10px] h-5">dry-run available</Badge>}
                  </div>
                  <div className="text-sm font-medium mb-1">{item.title}</div>
                  {item.context && <div className="text-xs text-muted-foreground line-clamp-2">{item.context}</div>}
                </div>
                <div className="flex flex-wrap gap-1.5 justify-end shrink-0">
                  {item.options.map((opt) => (
                    <Button
                      key={opt}
                      size="sm"
                      variant={opt === "approve" ? "default" : opt === "reject" ? "destructive" : "outline"}
                      className="h-7 text-xs"
                      disabled={busy === item.id}
                      onClick={() => {
                        if (item.source === "decision") handleDecision(item.id, opt);
                        else if (item.source === "field-ops") handleFieldTask(item.id, opt === "approve", false);
                      }}
                    >
                      {busy === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : opt === "approve" ? <Check className="h-3 w-3" /> : opt === "reject" ? <X className="h-3 w-3" /> : null}
                      <span className="ml-1">{opt}</span>
                    </Button>
                  ))}
                  {item.dryRun && (
                    <Button
                      size="sm" variant="outline" className="h-7 text-xs"
                      disabled={busy === item.id}
                      onClick={() => handleFieldTask(item.id, true, true)}
                    >
                      <FlaskConical className="h-3 w-3" />
                      <span className="ml-1">Dry-run</span>
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
