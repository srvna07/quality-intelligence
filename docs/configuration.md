# Configuration

Each app reads its own `.env` file. Copy the `.env.example` next to it and fill it in. Never commit `.env` files; they are ignored by git and Docker.

The API validates every value at startup and refuses to start with a list of what is wrong.

## `apps/llm-gateway/.env`

| Variable | Required | Default | Notes |
|---|---|---|---|
| `GEMINI_API_KEY` | yes | | From https://aistudio.google.com/app/apikey. Only the gateway reads it. |
| `LITELLM_MASTER_KEY` | yes | | Shared secret the API uses to call the gateway. Must start with `sk-`. Generate: `node -e "console.log('sk-' + require('crypto').randomBytes(24).toString('hex'))"` |
| `QI_PRIMARY_MODEL` | no | `gemini/gemini-3.8-flash` | Model behind the `qi-default` alias |
| `QI_FALLBACK_MODEL` | no | `gemini/gemini-3.5-flash-lite` | Model behind `qi-fallback`, used when the primary keeps failing |
| `LITELLM_PORT` | no | `4000` | Must match `LLM_BASE_URL` in the API |

## `apps/api/.env`

### Database and server

| Variable | Notes |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` | Used by `pnpm db:up` to start PostgreSQL |
| `DATABASE_URL` | Prisma connection string |
| `TEST_DATABASE_URL` | Separate database for automated tests; its name must end in `_test` |
| `PORT` | API port, default 6002 |
| `CORS_ORIGIN` | The web app origin |
| `APP_PUBLIC_URL` | Public web address used in invitation links; defaults to `CORS_ORIGIN`. Set it when hosted so links never point at localhost |
| `SWAGGER_ENABLED` | `true` serves Swagger at `/api/docs`; keep it off when hosted |
| `LOG_FORMAT` | `pretty` locally, `json` when hosted |
| `RATE_LIMIT_MAX_REQUESTS` | Requests per client IP per minute on login, AI, integration and run routes |

### Security

| Variable | Notes |
|---|---|
| `JWT_SECRET` | At least 32 characters |
| `JWT_EXPIRES_IN`, `JWT_ISSUER` | Access token lifetime and issuer |
| `REFRESH_TOKEN_TTL_DAYS`, `REFRESH_COOKIE_SECURE`, `REFRESH_COOKIE_SAME_SITE` | Refresh session settings. Set `REFRESH_COOKIE_SECURE=true` behind HTTPS |
| `ENCRYPTION_KEY` | 32 random bytes, base64. Encrypts tracker tokens, PATs, environment passwords and the SMTP password. Changing it makes stored secrets unreadable, so integrations must be reconnected |
| `LOGIN_MAX_FAILED_ATTEMPTS` | Default 5 |
| `LOGIN_LOCKOUT_MINUTES` | Default 15 |
| `INVITATION_TTL_HOURS` | How long an invitation link works, default 72 |
| `SMTP_TIMEOUT_MS` | Connection and send timeout for invitation email, default 15000. SMTP accounts themselves are entered in Administration → Email configuration, not here (see [rbac.md](rbac.md#email-delivery-smtp)) |

### AI

| Variable | Default | Notes |
|---|---|---|
| `LLM_BASE_URL` | | Gateway URL, e.g. `http://localhost:4000`. When empty, AI endpoints return 503 and everything else works |
| `LLM_API_KEY` | | Same value as `LITELLM_MASTER_KEY` |
| `LLM_MODEL` | `qi-default` | Gateway alias to use |
| `LLM_REQUEST_TIMEOUT_MS` | 120000 | Per model call |
| `LLM_STATUS_TIMEOUT_MS` | 5000 | For the gateway status check |
| `AI_JOB_CONCURRENCY` | 4 | AI jobs per API process |
| `AI_DATA_REDACTION` | `secrets` | `secrets` removes credentials (keys, tokens, passwords) from model input; `strict` also removes emails, card numbers and phone numbers; `off` disables it |
| `AI_PROJECT_MONTHLY_TOKEN_LIMIT` | 0 | Default monthly token budget per project; 0 means no limit. Leads and admins can set a project's own budget on the AI Activity page |
| `LLM_PRICE_INPUT_PER_MTOK`, `LLM_PRICE_OUTPUT_PER_MTOK` | 0 | US dollars per million input and output tokens for your model, used to estimate cost. 0 means cost is not shown |

### Integrations and MCP

| Variable | Default | Notes |
|---|---|---|
| `GITHUB_API_URL` | `https://api.github.com` | Use `https://HOST/api/v3` for GitHub Enterprise Server |
| `MCP_SERVER_ENABLED` | `true` | Serves the read-only MCP endpoint at `/api/v1/mcp` |
| `SECURITY_TESTING_ENABLED` | `false` | Security testing tools (OWASP ZAP) stay *not authorised* in the skill tool registry unless this is `true` |
| `SECURITY_TESTING_ALLOWED_HOSTS` | empty | Comma-separated hosts you own and may scan; required with `SECURITY_TESTING_ENABLED` |
| `ZAP_API_URL` | unset | Address of an OWASP ZAP daemon; without it ZAP shows as *not configured* |

Azure DevOps organisation URLs are set per integration in the app.

### Runner and seed

| Variable | Notes |
|---|---|
| `PLAYWRIGHT_BROWSERS_PATH`, `RUNNER_DIR`, `RUNNER_PYTHON`, `RUN_ARTIFACTS_DIR` | Browser and runner locations |
| `RUNNER_MAX_CONCURRENCY`, `RUN_TIMEOUT_SECONDS` | Run queue tuning |
| `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`, `SEED_USER_FIRST_NAME`, `SEED_USER_LAST_NAME` | First account created by `db:seed`; it becomes the organisation owner and a platform administrator |
| `SEED_ORGANIZATION_NAME` | Name of the organisation the seed creates, default "Default organisation" |
| `SKILLS_DIR` | Folder of SKILL.md files the seed loads |
| `RUN_SEED` | Docker only: seed on container start |

## `apps/web/.env`

| Variable | Notes |
|---|---|
| `VITE_API_URL` | The API address. This is the only setting the browser sees; it holds no secrets |
| `WEB_PORT` | Must match `CORS_ORIGIN` |
