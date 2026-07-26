import { snapshotSandbox, ok, err } from "@/lib/exo-api-helpers";
import { exoBridge } from "@/lib/exo-bridge";
import { z } from "zod";

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return err("Invalid JSON"); }
  const parsed = z.object({
    agentId: z.string().min(1),
    sandboxId: z.string().min(1),
    snapshotId: z.string().optional(),
    provider: z.string().optional(), // teleport target
    conversationId: z.string().nullable().optional(),
  }).safeParse(body);
  if (!parsed.success) return err(`Validation: ${parsed.error.message}`);

  // If a snapshotId is given, we're restoring (start from snapshot).
  // Else we're snapshotting.
  if (parsed.data.snapshotId) {
    // Restore / start. In live mode exo-bridge handles it. In mirror mode
    // we just log a sandbox_started event on the owning conversation (if any).
    if (parsed.data.conversationId) {
      await exoBridge.startSandbox(parsed.data.agentId, parsed.data.sandboxId, parsed.data.snapshotId);
    }
    return ok({ started: true, snapshotId: parsed.data.snapshotId, provider: parsed.data.provider });
  }

  if (!parsed.data.conversationId) return err("conversationId required to snapshot (or pass snapshotId to restore)");
  const snapshot = await snapshotSandbox(parsed.data.agentId, parsed.data.conversationId, parsed.data.sandboxId);
  return ok({ snapshot });
}
