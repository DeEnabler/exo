import { ok } from "@/lib/exo-api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  // Live vs mirror is a server-side fact (env var). Expose to the client.
  const live = !!process.env.EXO_HTTP_URL;
  return ok({ live, httpUrl: live ? process.env.EXO_HTTP_URL : null });
}
