import { listSnapshots, snapshotSandbox, ok, err } from "@/lib/exo-api-helpers";
import { z } from "zod";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const agentId = url.searchParams.get("agentId");
  const conversationId = url.searchParams.get("conversationId");
  if (!agentId || !conversationId) return err("agentId and conversationId required");
  const snapshots = await listSnapshots(agentId, conversationId);
  return ok({ snapshots });
}

const snapshotCreateSchema = z.object({
  sandboxId: z.string().min(1),
  // ownerId is the conversationId (Conversation scope) or agentId (Agent scope)
  ownerId: z.string().min(1),
  scope: z.enum(["Agent", "Conversation", "Turn"]).optional(),
});

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return err("Invalid JSON"); }
  const parsed = snapshotCreateSchema.safeParse(body);
  if (!parsed.success) return err(`Validation: ${parsed.error.message}`);
  const { sandboxId, ownerId, scope } = parsed.data;
  // In mirror mode, agentId = ownerId for Agent scope, else ownerId is the conversationId
  // and we need the agentId. The sandbox file is stored under the agent dir, so resolve it.
  const agentId = scope === "Agent" ? ownerId : ownerId;
  const conversationId = scope === "Agent" ? null : ownerId;
  const snap = await snapshotSandbox(agentId, conversationId, sandboxId);
  return ok({ snapshot: snap });
}
