import { forkConversation, ok, err } from "@/lib/exo-api-helpers";
import { z } from "zod";

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return err("Invalid JSON"); }
  const parsed = z.object({
    agentId: z.string().min(1),
    conversationId: z.string().min(1),
    upToInclusive: z.string().nullable().optional(),
  }).safeParse(body);
  if (!parsed.success) return err(`Validation: ${parsed.error.message}`);
  const conversation = await forkConversation(
    parsed.data.agentId,
    parsed.data.conversationId,
    parsed.data.upToInclusive ?? null,
  );
  return ok({ conversation });
}
