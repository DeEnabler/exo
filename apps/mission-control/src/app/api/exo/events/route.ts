import { getEvents, ok, err } from "@/lib/exo-api-helpers";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const agentId = url.searchParams.get("agentId");
  const conversationId = url.searchParams.get("conversationId");
  if (!agentId || !conversationId) return err("agentId and conversationId required");
  const afterExclusive = url.searchParams.get("afterExclusive");
  const beforeExclusive = url.searchParams.get("beforeExclusive");
  const types = url.searchParams.get("types")?.split(",").filter(Boolean);
  const limit = url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : undefined;
  const result = await getEvents(agentId, conversationId, {
    afterExclusive: afterExclusive ?? null,
    beforeExclusive: beforeExclusive ?? null,
    types: (types ?? undefined) as import("@/lib/types").EventKind[] | undefined,
    limit,
  });
  return ok({ events: result.events, hasMore: result.hasMore });
}
