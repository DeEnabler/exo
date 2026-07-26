"use client";

import { useMemo, useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  Position,
  Handle,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useLineage } from "@/hooks/use-exo";
import { Bot, MessageSquare, GitBranch, Loader2 } from "lucide-react";
import type { LineageNode } from "@/lib/types";
import { cn } from "@/lib/utils";

interface LineageGraphProps {
  focusId?: string;
}

const nodeColor: Record<LineageNode["kind"], string> = {
  agent: "bg-substrate/20 border-substrate/50 text-substrate-foreground",
  conversation: "bg-executor/20 border-executor/50 text-executor-foreground",
  fork: "bg-info/20 border-info/50 text-info",
};

const nodeIcon: Record<LineageNode["kind"], typeof Bot> = {
  agent: Bot,
  conversation: MessageSquare,
  fork: GitBranch,
};

function LineageNodeCard({ data, selected }: { data: { label: string; kind: LineageNode["kind"]; refId: string }; selected: boolean }) {
  const Icon = nodeIcon[data.kind];
  return (
    <div
      className={cn(
        "rounded-md border px-3 py-2 text-xs font-medium shadow-sm min-w-32 max-w-48",
        nodeColor[data.kind],
        selected && "ring-2 ring-ring",
      )}
    >
      <Handle type="target" position={Position.Top} className="!h-2 !w-2 !bg-muted-foreground" />
      <div className="flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{data.label}</span>
      </div>
      <div className="font-mono text-[10px] opacity-70 mt-0.5">{data.refId.slice(0, 12)}</div>
      <Handle type="source" position={Position.Bottom} className="!h-2 !w-2 !bg-muted-foreground" />
    </div>
  );
}

const nodeTypes = { lineage: LineageNodeCard };

export function LineageGraph({ focusId }: LineageGraphProps) {
  const { graph, loading, error } = useLineage();

  const nodes: Node[] = useMemo(() => {
    return graph.nodes.map((n: LineageNode) => ({
      id: n.id,
      type: "lineage",
      position: layoutNode(n, graph.nodes),
      data: { label: n.label, kind: n.kind, refId: n.refId },
      selected: focusId ? n.refId === focusId || n.id === focusId : false,
    }));
  }, [graph.nodes, focusId]);

  const edges: Edge[] = useMemo(() => {
    return graph.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.kind === "forked_from" ? "forked" : undefined,
      animated: e.kind === "forked_from",
      style: e.kind === "forked_from"
        ? { stroke: "var(--info)", strokeDasharray: "4 2" }
        : { stroke: "var(--border)" },
    }));
  }, [graph.edges]);

  if (loading) {
    return <div className="flex items-center justify-center h-64 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading lineage…</div>;
  }
  if (error) {
    return <div className="flex items-center justify-center h-64 text-sm text-destructive">Error: {error}</div>;
  }
  if (graph.nodes.length === 0) {
    return <div className="flex items-center justify-center h-64 text-sm text-muted-foreground">No lineage yet — fork a conversation to create a branch</div>;
  }

  return (
    <div className="h-[calc(100vh-12rem)] w-full rounded-md border border-border/40 bg-card/30 glass">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
        colorMode="dark"
      >
        <Background gap={16} size={1} />
        <Controls className="!bg-card !border-border" />
        <MiniMap
          className="!bg-card !border-border"
          nodeColor={(n) => {
            const kind = (n.data as { kind?: LineageNode["kind"] })?.kind;
            return kind === "fork" ? "var(--info)" : kind === "agent" ? "var(--substrate)" : "var(--executor)";
          }}
        />
      </ReactFlow>
    </div>
  );
}

// Simple deterministic layout: agents in column 0, conversations in column 1, forks in column 2.
// ponytail: O(n) layout, no dagre — fine up to ~50 nodes. Upgrade path: pull in @dagrejs/dagre.
function layoutNode(n: LineageNode, all: LineageNode[]): { x: number; y: number } {
  const col = n.kind === "agent" ? 0 : n.kind === "conversation" ? 1 : 2;
  const sameKind = all.filter((x) => x.kind === n.kind);
  const row = sameKind.findIndex((x) => x.id === n.id);
  return { x: col * 280, y: row * 90 };
}
