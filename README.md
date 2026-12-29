# Agent memory with Leyline and MCP

Keep decisions and service dependencies in one graph per repository. A coding
agent can look up a decision by keyword, then follow its links to see what a
change might affect.

This starter accompanies [Serverless graph database memory for AI agents over MCP](https://leylinedb.com/blog/serverless-graph-database-mcp-agent-memory/).
See the [MCP server guide](https://leylinedb.com/docs/mcp) for tool inputs,
access controls, and troubleshooting.

## What it stores

```text
Decision --AFFECTS--> Service <--DEPENDS_ON-- Service
```

The decision "Auth tokens moved from Redis to Postgres" affects Login API.
Session worker depends on Login API. Checkout depends on Session worker, so
a change to Login API can affect Checkout two hops away.

```text
auth-tokens-postgres --AFFECTS--> login-api
session-worker --DEPENDS_ON--> login-api
checkout --DEPENDS_ON--> session-worker
```

Each node has a unique string `key`. A `Decision` also has a `summary` for
search and a `status` such as `active`. Setup leaves the graph empty.

## Setup

### 1. Create the graph and index

In the [Leyline console](https://console.leylinedb.com), create an empty graph
named `agent-memory` with the default node keys. Open the graph's indexes and
create a [full-text index](https://leylinedb.com/docs/cypher/full-text) with
these settings.

| Field | Value |
| --- | --- |
| Index ID | `decision-summary` |
| Type | Full text (`fullText`) |
| Property | `summary` |

Leave label and order unset. Full-text indexes cover the property across all
labels. Wait for `ready` before searching. Console setup and MCP sign-in need
no API key.

<details>
<summary>Optional setup script for a new graph</summary>

Use this in place of the console step. You need Node.js 22.18.0 or later
and an API key for a separate setup account with `graphCreator` on the
organization. Set `LEYLINE_API_KEY` and `LEYLINE_ORGANIZATION_ID` in your
environment. Keep the key out of project files and MCP configs.

```sh
npm install
node scripts/init-memory-graph.mjs --help
node scripts/init-memory-graph.mjs
```

The script uses [@leylinedb/client](https://www.npmjs.com/package/@leylinedb/client)
0.3.0. Set `LEYLINE_GRAPH_NAME` to change the default `agent-memory` and
`LEYLINE_REGION` to override the organization's home region. Only set
`LEYLINE_BASE_URL` for a trusted API endpoint. It defaults to
`https://api.leylinedb.com` and receives the API key.

The script prints the graph ID and initial index status. If the name already
exists, it stops. If index creation fails after the graph was created, finish
the index setup on that graph in the console.

</details>

### 2. Connect your MCP client

In **Access > Service accounts**, choose **New service account**. Grant
**Graph reader** on this graph. Add **Graph writer** only if the agent should
record decisions. Review each write before allowing it.

Choose one client below. Each person signs in through OAuth and selects the
organization and service account in the browser. Approval requires `owner` or
`accessAdmin`. The Streamable HTTP endpoint is `https://mcp.leylinedb.com/mcp`.
It accepts OAuth tokens only. Merge entries into any existing config files.

**Claude Code**

```sh
claude mcp add --transport http leyline https://mcp.leylinedb.com/mcp
claude mcp login leyline
```

For shared project setup, copy [claude-code.mcp.json](configs/claude-code.mcp.json)
to `.mcp.json` at the repository root and sign in from `/mcp`.

**Codex**

```sh
codex mcp add leyline --url https://mcp.leylinedb.com/mcp
codex mcp login leyline
```

**Cursor**

Copy [cursor.mcp.json](configs/cursor.mcp.json) to `.cursor/mcp.json`.
Open **Customize**, enable `leyline`, and sign in.

**Gemini CLI**

```sh
gemini mcp add --transport http leyline https://mcp.leylinedb.com/mcp
```

Start `gemini` and run `/mcp auth leyline`.

**Google Antigravity**

```sh
agy mcp add --type http leyline https://mcp.leylinedb.com/mcp
```

Alternatively, copy [antigravity.mcp_config.json](configs/antigravity.mcp_config.json)
to `.agents/mcp_config.json`. In Antigravity CLI, run `/mcp`, select `leyline`,
and choose **Authenticate**. In the app, use **Plugins > Installed > MCP Servers >
Add MCP Server (+) > + Custom**, enter the endpoint, keep **OAuth client**
on **Automatic**, then choose **Add** and **Authenticate**.

**OpenCode**

```sh
opencode mcp add leyline --url https://mcp.leylinedb.com/mcp
opencode mcp auth leyline
```

You can also copy [opencode.jsonc](configs/opencode.jsonc) to the project
root and authenticate with `/mcps`.

**Other clients**

Use the same endpoint and approve access in the Leyline console.

- **VS Code** - Run **Chat: Open Customizations** from the Command Palette.
  Select **MCP Servers**, add a server, and choose HTTP.
- **ChatGPT** - In [Plugins](https://chatgpt.com/plugins), select **+**,
  then **Add custom MCP server** and choose OAuth if your workspace allows it.
- **Grok** - Add a custom MCP server in [Connectors](https://grok.com/connectors)
  and choose OAuth.
- **Claude on the web and Claude Desktop** - Add a custom connector in
  [Connectors](https://claude.ai/customize/connectors). Choose OAuth if prompted.
  On Team and Enterprise, an owner adds it for the organization first.

### 3. Add project instructions

Copy [the memory instructions](prompts/agent-instructions.md) into your
`CLAUDE.md`, `AGENTS.md`, or a project rule in `.cursor/rules/`. If you chose
another graph name, update it there and in the prompts below.

### 4. Verify the connection

Ask your agent to run this read-only check.

> Use list_graphs to find agent-memory. Confirm its ID with describe_graph,
> then use list_indexes and get_index to check decision-summary. Tell me its
> type, property and status.

Expect `fullText`, `summary`, and `ready`. If the graph is missing, check the
service account's reader grant and the organization you approved. Try the
prompts below in order on a test graph. The first requires write access.

## Example prompts

1. "Remember this active decision as auth-tokens-postgres with the summary
   'Auth tokens moved from Redis to Postgres'. It affects Login API (login-api).
   Session worker (session-worker) depends on Login API and Checkout (checkout)
   depends on Session worker. Show me the writes for approval, then verify them."
2. "Search decision-summary for 'auth tockens' with distance 1. Which active
   decision did you find, and which service does it affect?"
3. "Before I change Login API, trace its dependents up to two hops away.
   Show how Checkout is connected and which decision I should review."

## Cost

The [pay-as-you-go plan](https://leylinedb.com/pricing) has a $0 monthly base,
no per-graph fee, and no idle compute charge. The table lists the monthly free allowances.

| Meter | Free each month |
| --- | ---: |
| Graph storage and index storage | 0.1 GB each |
| Read requests (including algorithm requests) and write requests | 10,000 each |
| Read units | 1,000,000 |
| Write units | 10,000 |
| Data import, graph export, and data egress | 0.1 GB each |

MCP queries count toward usage. Algorithm compute, time-travel history, backups,
backup replicas, restore, and replication have no free allowance. You can set a
monthly spend cap in the console.

## License

[MIT](LICENSE) - Copyright (c) 2026 Leyline LLC.
