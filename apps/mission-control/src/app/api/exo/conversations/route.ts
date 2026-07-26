import { listConversations, newConversation, ok, err } from "@/lib/exo-api-helpers";
import { z } from "zod";

export async function GET(req: Request) {
  const agentId = new URL(req.url).searchParams.get("agentId");
  if (!agentId) return err("agentId required");
  const conversations = await listConversations(agentId);
  return ok({ conversations });
}

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return err("Invalid JSON"); }
  const parsed = z.object({
    agentId: z.string().min(1),
    slug: z.string().min(1).max(100),
    name: z.string().min(1).max(200),
  }).safeParse(body);
  if (!parsed.success) return err(`Validation: ${parsed.error.message}`);
  const conversation = await newConversation(parsed.data.agentId, parsed.data.slug, parsed.data.name);
  return ok({ conversation });
}
