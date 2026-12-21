# Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "AI is not configured" | `LLM_BASE_URL` is empty in `apps/api/.env`. Set it and restart the API |
| "The AI service is unavailable" | Gateway not running or not reachable. `curl http://localhost:4000/health/liveliness`; start it with `pnpm llm:start` or `pnpm db:up` |
| "The AI gateway rejected the request" | `LLM_API_KEY` does not match `LITELLM_MASTER_KEY`, or `LLM_MODEL` is not an alias in `config.yaml` |
| Gateway log: "Missing Gemini API key" or "API key not valid" | Set a valid `GEMINI_API_KEY` in `apps/llm-gateway/.env` and restart the gateway |
| AI requests return 503 "busy" | `AI_JOB_CONCURRENCY` reached; wait or raise it |
| Frequent 429s from Gemini | Free-tier limits. Use a paid key or a lighter `QI_PRIMARY_MODEL` |
| `pnpm llm:install` fails | Install Python 3.10+ and make sure `python3` (or `py` on Windows) is on the PATH |
| GitHub "rejected the credentials" | Token expired, not granted to the repository, or missing Issues permission |
| GitHub repository missing from the list | Fine-grained tokens only see repositories granted to them, and repositories need Issues enabled |
| Azure "could not find that project" | Check the organisation URL format and that the PAT is scoped to that organisation |
| Azure bug created as Issue | The process template has no Bug type; this is expected (Basic process) |
| Sync stops with a rate limit message | Wait for the time shown, then sync again; use "Changed since" to sync less |
| Integration shows "Needs attention" | The last test or sync failed; the card shows why. Test the connection, then Edit or Reconnect |
| Account locked | Wait `LOGIN_LOCKOUT_MINUTES`, or an admin resets the password on the Users page |
| `/health/ready` reports browsers error | Install Chromium for the runner (see README) |
| API refuses to start | Read the list of invalid settings it prints; compare with `.env.example` |
| "You are not a member of this project" | An admin or QA lead adds you on the Projects page (Manage members) |
| A user sees no projects after signing in | New users only see projects they are added to |
| AI requests return 429 with "AI budget" | The project used its monthly token budget; a lead or admin can raise it on the AI Activity page |
| Model output shows `[REDACTED_TOKEN]` | A credential was found in the input and removed before the AI call, as intended |
