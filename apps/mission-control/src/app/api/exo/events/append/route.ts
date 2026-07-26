import { appendEvent, ok, err } from "@/lib/exo-api-helpers";
import { z } from "zod";

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return err("Invalid JSON"); }
  const parsed = z.object({
    agentId: z.string().min(1),
    conversationId: z.string().min(1),
    sessionId: z.string().optional(),
    turnId: z.string().optional(),
    data: z.object({ type: z.string() }).passthrough(),
  }).safeParse(body);
  if (!parsed.success) return err(`Validation: ${parsed.error.message}`);
  const event = await appendEvent(
    parsed.data.agentId,
    parsed.data.conversationId,
    parsed.data.sessionId,
    parsed.data.turnId,
    parsed.data.data as import("@/lib/types").EventData,
  );
  return ok({ event });
}
