# MCP

The platform uses MCP in two directions.

## MCP server (read-only)

MCP clients such as Claude Desktop or an IDE agent can read projects, requirements, traceability, insights, runs and defects.

- Endpoint: `POST {API}/api/v1/mcp` (Streamable HTTP, stateless, JSON responses). Turn off with `MCP_SERVER_ENABLED=false`.
- Auth: a personal access token (`qi_pat_…`) created under **Account → Personal access tokens**, sent as `Authorization: Bearer qi_pat_…`. Tokens are shown once, stored as SHA-256 hashes, can expire, are revoked when the user is deactivated, and act with the user's account.

| Tool | Arguments | Returns |
|---|---|---|
| `list_projects` | | Projects with environments |
| `list_requirements` | `projectId`, optional `search`, `source` | Requirements |
| `get_traceability` | `projectId` | Traceability matrix |
| `get_quality_insights` | `projectId` | Quality score and lists |
| `get_release_readiness` | `projectId` | Verdict, gates and risk-ranked regression list; usable as a release gate in CI |
| `list_skills` | `projectId`, `domain?` | Active testing skills (shared and the project's own) with domain, workflow steps, tools and quality score |
| `recommend_skills` | `projectId`, `stage`, `text` | Which skills Quality Intelligence would apply to an input at a workflow step, with reasons and tool availability |
| `list_test_runs` | `projectId`, optional `status`, `limit` | Recent runs |
| `get_test_run` | `projectId`, `runId` | Run with steps, failure and latest investigation |
| `list_defects` | `projectId`, optional `status` | Defects |

All tools are read-only; nothing an MCP client sends can change data. Each tool checks the same permission as the matching API route (for example `requirements:view`), with the token user's organisation and project roles. A token only sees projects of its user's organisation that the user can open.

Example client configuration (a client that supports remote HTTP servers):

```json
{
  "mcpServers": {
    "quality-intelligence": {
      "url": "http://localhost:6002/api/v1/mcp",
      "headers": { "Authorization": "Bearer qi_pat_your_token" }
    }
  }
}
```

## Playwright MCP client

To write scripts, the API starts `@playwright/mcp` as a child process with a minimal environment, lets the planner model explore the selected environment through an allow-list of browser tools, and limits navigation to the environment's origin. See [agents.md](agents.md#prompt-safety).
