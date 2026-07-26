import { z } from "zod";
import { getExoAgent, ok, err } from "@/lib/exo-api-helpers";
import { listAgentTools, installAgentTool, uninstallAgentTool } from "@/lib/exo-api-helpers";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = await getExoAgent(id);
  if (!agent) return err("Agent not found", 404);
  const tools = await listAgentTools(id);
  return ok({ tools });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try { body = await req.json(); } catch { return err("Invalid JSON"); }
  const parsed = z.object({
    name: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
    moduleSource: z.string().min(1).max(100_000),
  }).safeParse(body);
  if (!parsed.success) return err(`Validation: ${parsed.error.message}`);
  await installAgentTool(id, parsed.data.name, parsed.data.moduleSource);
  return ok({ name: parsed.data.name });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(req.url);
  const name = url.searchParams.get("name");
  if (!name) return err("name query param required");
  await uninstallAgentTool(id, name);
  return ok({ removed: name });
}
