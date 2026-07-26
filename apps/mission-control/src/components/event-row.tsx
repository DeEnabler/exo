"use client";

import { cn } from "@/lib/utils";
import type { ExoEvent } from "@/lib/types";
import { GitBranch, Wrench, MessageSquare, Package, AlertCircle, Box, Circle } from "lucide-react";

interface EventRowProps {
  event: ExoEvent;
  index: number;
  highlighted: boolean;
}

const typeIcon: Record<string, typeof Circle> = {
  conversation_created: Circle,
  conversation_forked: GitBranch,
  session_started: Circle,
  session_ended: Circle,
  turn_started: Circle,
  turn_ended: Circle,
  messages: MessageSquare,
  tool_requested: Wrench,
  tool_result: Wrench,
  artifact_written: Package,
  sandbox_created: Box,
  sandbox_started: Box,
  sandbox_snapshotted: Box,
  sandbox_process_started: Box,
  sandbox_process_state_updated: Box,
  sandbox_process_event: Box,
  error: AlertCircle,
  custom: Circle,
};

const typeColor: Record<string, string> = {
  conversation_forked: "text-info",
  tool_requested: "text-warning",
  tool_result: "text-warning",
  error: "text-destructive",
  sandbox_created: "text-chart-3",
  sandbox_started: "text-chart-3",
  sandbox_snapshotted: "text-chart-3",
  messages: "text-foreground",
  custom: "text-muted-foreground",
};

export function EventRow({ event, index, highlighted }: EventRowProps) {
  const Icon = typeIcon[event.data.type] ?? Circle;
  const color = typeColor[event.data.type] ?? "text-foreground";
  const time = new Date(event.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3 });
  const summary = summarize(event);

  return (
    <div
      className={cn(
        "group flex items-start gap-2 px-3 py-1.5 border-b border-border/30 hover:bg-accent/30",
        highlighted && "bg-info/10 ring-1 ring-info/30",
        event.data.type === "conversation_forked" && "bg-info/5",
      )}
    >
      <span className="select-none text-muted-foreground/60 tabular-nums w-10 text-right shrink-0">{index + 1}</span>
      <Icon className={cn("h-3.5 w-3.5 mt-0.5 shrink-0", color)} />
      <span className="select-none text-muted-foreground/80 tabular-nums shrink-0 w-24">{time}</span>
      <span className={cn("shrink-0 font-medium", color)}>{event.data.type}</span>
      <span className="flex-1 truncate text-muted-foreground">{summary}</span>
    </div>
  );
}

function summarize(event: ExoEvent): string {
  const d = event.data;
  switch (d.type) {
    case "conversation_created": return `slug="${d.slug}" name="${d.name}"`;
    case "conversation_forked": return `from ${d.sourceConversationId.slice(0, 8)}${d.upToInclusive ? ` @ ${d.upToInclusive.slice(0, 8)}` : ""}`;
    case "messages": return `${d.messages.length} msg${d.usage ? ` · in=${d.usage.inputTokens} out=${d.usage.outputTokens}` : ""}`;
    case "tool_requested": return `${d.request.name}(${truncate(JSON.stringify(d.request.args))})`;
    case "tool_result": return `${d.result.ok ? "ok" : "err"}: ${truncate(typeof d.result.output === "string" ? d.result.output : JSON.stringify(d.result.output))}`;
    case "artifact_written": return `${d.path} v${d.version}`;
    case "sandbox_created": return `${d.provider} ${d.image.slice(0, 30)} [${d.scope}]`;
    case "sandbox_started": return `id=${d.sandboxId.slice(0, 8)}${d.snapshotId ? ` from ${d.snapshotId.slice(0, 8)}` : ""}`;
    case "sandbox_snapshotted": return `sb=${d.sandboxId.slice(0, 8)} snap=${d.snapshotId.slice(0, 8)}`;
    case "sandbox_process_started": return `sb=${d.sandboxId.slice(0, 8)} pid=${d.pid}`;
    case "error": return d.message;
    case "custom": return `${d.eventType}: ${truncate(JSON.stringify(d.payload))}`;
    default: return "";
  }
}

function truncate(s: string, n = 80): string {
  return s.length > n ? s.slice(0, n) + "…" : s;
}
