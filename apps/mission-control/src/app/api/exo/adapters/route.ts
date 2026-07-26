import { listAdapters, listScheduledTasks, ok } from "@/lib/exo-api-helpers";

export async function GET() {
  const [adapters, scheduledTasks] = await Promise.all([listAdapters(), listScheduledTasks()]);
  return ok({ adapters, scheduledTasks });
}
