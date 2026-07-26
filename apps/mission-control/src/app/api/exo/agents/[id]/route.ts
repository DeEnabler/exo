import { getExoAgent, getExoAgentConfig, putExoAgentConfig, ok, err } from "@/lib/exo-api-helpers";
import { exoAgentConfigSchema } from "@/lib/validations";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = await getExoAgent(id);
  if (!agent) return err("Agent not found", 404);
  const config = await getExoAgentConfig(id);
  return ok({ agent, config });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: unknown;
  try { body = await req.json(); } catch { return err("Invalid JSON"); }
  const parsed = z.object({ config: exoAgentConfigSchema, rebuild: z.boolean().optional() }).safeParse(body);
  if (!parsed.success) return err(`Validation: ${parsed.error.message}`);
  await putExoAgentConfig(id, parsed.data.config);
  if (parsed.data.rebuild) {
    // Mirror mode: nothing to rebuild. Live mode: exoharness queues a guardian restart.
    // The self_mod custom event is logged inside putExoAgentConfig.
  }
  return ok({ config: parsed.data.config, rebuildQueued: !!parsed.data.rebuild });
}

import { z } from "zod";
