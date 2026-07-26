// Shared helpers for EXO API routes. Keeps route handlers thin.
import { NextResponse } from "next/server";
import { exoBridge } from "./exo-bridge";
import { isLiveExo } from "./exo-bridge";
import { listExoAgents, getExoAgent, newExoAgent, getExoAgentConfig, putExoAgentConfig, listConversations, newConversation, getEvents, getEvent, appendEvent, forkConversation, listSandboxes, createSandbox, snapshotSandbox, listSnapshots, listAdapters, listScheduledTasks, listSecrets, listBindings, putBinding, getLineage, installAgentTool, uninstallAgentTool, listAgentTools } from "./exo-mirror";

// Re-export for route handlers
export { exoBridge, isLiveExo };
export {
  listExoAgents, getExoAgent, newExoAgent, getExoAgentConfig, putExoAgentConfig,
  listConversations, newConversation, getEvents, getEvent, appendEvent, forkConversation,
  listSandboxes, createSandbox, snapshotSandbox, listSnapshots,
  listAdapters, listScheduledTasks, listSecrets, listBindings, putBinding,
  getLineage, installAgentTool, uninstallAgentTool, listAgentTools,
};

export function ok(data: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: true, ...data });
}

export function err(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

// Resolve an agentId from the query string. In mirror mode the agentId is
// always required (we need to know which subdir to read). In live mode the
// exoharness process tracks agents by id alone, so it's also required.
export function requireAgentId(req: Request): string | null {
  const url = new URL(req.url);
  return url.searchParams.get("agentId");
}

export function requireQuery(req: Request, key: string): string | null {
  return new URL(req.url).searchParams.get(key);
}
