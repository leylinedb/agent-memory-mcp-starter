import { ConflictException, IndexStatus, IndexType, LeylineClient, ServiceError } from "@leylinedb/client";

const usage = `Usage: node scripts/init-memory-graph.mjs [--help]

Create a new graph and a decision-summary full-text index on summary.

Required:
  LEYLINE_API_KEY          Service account API key for graph creation
  LEYLINE_ORGANIZATION_ID  Organization that will own the graph

Optional:
  LEYLINE_GRAPH_NAME       New graph name (default: agent-memory)
  LEYLINE_REGION           Graph home region (default: organization home region)
  LEYLINE_BASE_URL         Trusted API endpoint (default: https://api.leylinedb.com)`;

async function main(args) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(usage);
    return;
  }
  if (args.length) {
    console.error(usage);
    process.exitCode = 1;
    return;
  }

  const env = process.env;
  const missing = ["LEYLINE_API_KEY", "LEYLINE_ORGANIZATION_ID"].filter(key => !env[key]?.trim());
  if (missing.length) {
    console.error("Set " + missing.join(" and ") + " before running setup. See --help.");
    process.exitCode = 1;
    return;
  }

  const name = env.LEYLINE_GRAPH_NAME?.trim() || "agent-memory";
  const organizationId = env.LEYLINE_ORGANIZATION_ID.trim();
  const homeRegion = env.LEYLINE_REGION?.trim() || undefined;
  const indexId = "decision-summary";
  let graphId;
  try {
    const client = new LeylineClient({
      token: env.LEYLINE_API_KEY.trim(),
      endpoint: env.LEYLINE_BASE_URL?.trim() || undefined,
    });
    const { graph } = await client.createGraph({ organizationId, name, homeRegion });
    graphId = graph.id;
    console.log(`Created graph ${name} (${graphId}).`);

    const { index } = await client.createIndex({
      organizationId,
      graphId,
      indexId,
      indexType: IndexType.FULL_TEXT,
      property: "summary",
    });
    console.log(`Index ${indexId} status: ${index.status}`);
    if (index.status === IndexStatus.CREATE_FAILED) {
      console.error("Check the index failure in the Leyline console.");
      process.exitCode = 1;
    }
  } catch (error) {
    process.exitCode = 1;
    if (!graphId && error instanceof ConflictException) {
      console.error("Graph creation conflict. Check for an existing graph in the console or set a new LEYLINE_GRAPH_NAME.");
      return;
    }
    const detail = error instanceof ServiceError ? `${error.name} (HTTP ${error.$metadata.status})` : "Check your API endpoint and connection.";
    console.error(graphId
      ? `Could not confirm index creation. Check ${indexId} on graph ${graphId} in the console. ${detail}`
      : `Could not confirm graph creation. ${detail}`);
  }
}

await main(process.argv.slice(2));
