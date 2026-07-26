import { getLineage, ok } from "@/lib/exo-api-helpers";

export async function GET() {
  const graph = await getLineage();
  return ok({ nodes: graph.nodes, edges: graph.edges });
}
