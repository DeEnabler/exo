import { z } from "zod";
import { listExoAgents, newExoAgent, ok, err } from "@/lib/exo-api-helpers";

export async function GET() {
  const agents = await listExoAgents();
  return ok({ agents });
}

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return err("Invalid JSON"); }
  const parsed = z.object({
    slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
    name: z.string().min(1).max(200),
  }).safeParse(body);
  if (!parsed.success) return err(`Validation: ${parsed.error.message}`);
  const agent = await newExoAgent(parsed.data.slug, parsed.data.name);
  return ok({ agent });
}
