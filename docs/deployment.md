# Deployment

## Docker Compose

```bash
pnpm app:up     # postgres, llm-gateway, api (Python runner and Chromium inside), web (nginx)
pnpm app:down
```

The API container gets `LLM_BASE_URL=http://llm-gateway:4000` automatically and waits for the database and gateway health checks. Ports bind to `127.0.0.1`; put a TLS reverse proxy in front for remote access.

## Production checklist

- Strong `JWT_SECRET`, `ENCRYPTION_KEY` and `LITELLM_MASTER_KEY`, kept in a secret manager, not in the image.
- `REFRESH_COOKIE_SECURE=true`, HTTPS everywhere, `CORS_ORIGIN` set to the real web origin.
- `LOG_FORMAT=json`, `SWAGGER_ENABLED=false`.
- Run `prisma migrate deploy` before starting a new version.
- Keep the gateway on a private network; only the API needs to reach it.
- Set `AI_PROJECT_MONTHLY_TOKEN_LIMIT` and the `LLM_PRICE_*` values so spend is limited and visible.
- Add people to projects on the Projects page; new users see nothing until they are added.
- Back up PostgreSQL and the run artifacts volume.
- Rotate tracker tokens through the Integrations page (Edit or Reconnect); rotating `ENCRYPTION_KEY` requires reconnecting every integration and re-entering environment passwords.

## Delivery pipeline

CI (see [testing.md](testing.md#continuous-integration)) gates merges on lint, types, tests, a dependency audit and image builds. For releases, run `prisma migrate deploy` as a one-off step before switching traffic, check `/health/ready`, and keep the previous image to roll back; migrations in this project only add columns or tables, so the previous version keeps working against the new schema. `get_release_readiness` (MCP) or `GET /api/v1/quality/release-readiness` can serve as a product-quality gate in the same pipeline.

## Scaling notes

- AI jobs and the run queue are per process. With several API replicas, each enforces its own limits; jobs are stored in PostgreSQL, so any replica can serve job status. A shared queue (for example BullMQ on Redis) is the next step for heavy, multi-replica use.
- The gateway is stateless and can run several replicas behind a load balancer.
- Health: `GET /health` (liveness) and `GET /health/ready` (database, runner, browsers).
