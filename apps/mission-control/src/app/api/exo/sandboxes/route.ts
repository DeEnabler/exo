import { listSandboxes, createSandbox, ok, err } from "@/lib/exo-api-helpers";
import { z } from "zod";

export async function GET(req: Request) {
  const agentId = new URL(req.url).searchParams.get("agentId");
  if (!agentId) return err("agentId required");
  const sandboxes = await listSandboxes(agentId);
  return ok({ sandboxes });
}

export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return err("Invalid JSON"); }
  const parsed = z.object({
    agentId: z.string().min(1),
    provider: z.enum(["Daytona","E2b","Sprites","Vercel","AwsAgentCore","AppleContainer","Docker","External","LocalProcess"]),
    image: z.string().min(1).max(500),
    scope: z.enum(["Agent", "Conversation", "Turn"]),
    ownerId: z.string().min(1),
  }).safeParse(body);
  if (!parsed.success) return err(`Validation: ${parsed.error.message}`);
  const sandbox = await createSandbox(
    parsed.data.agentId, parsed.data.provider, parsed.data.image,
    parsed.data.scope, parsed.data.ownerId,
  );
  return ok({ sandbox });
}
