import { listScheduledTasks, ok } from "@/lib/exo-api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  const tasks = await listScheduledTasks();
  return ok({ tasks });
}
