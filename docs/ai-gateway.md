# AI gateway: Gemini through LiteLLM

The API does not call Gemini directly. It calls a LiteLLM proxy (`apps/llm-gateway`) that speaks the OpenAI chat completions protocol and forwards to Gemini. This keeps the Gemini key out of the API, gives one place for retries, fallback and model choice, and lets you change providers without code changes.

No OpenAI account or key is needed. The API uses the `openai` npm package only as an HTTP client for the gateway.

## Run it

| Option | Commands |
|---|---|
| Docker | `pnpm db:up` starts PostgreSQL and the gateway. `pnpm app:up` also starts the API and web app and points the API at `http://llm-gateway:4000` |
| Local Python | `pnpm llm:install` once (creates `apps/llm-gateway/.venv` and installs the pinned `litellm[proxy]`), then `pnpm llm:start` |

Check it: `curl http://localhost:4000/health/liveliness` returns `"I'm alive!"`. In the app, the AI Activity page shows whether the gateway is reachable and which models it serves (`GET /api/v1/ai/status`).

## Model aliases

`apps/llm-gateway/config.yaml` defines two aliases:

| Alias | Model (default) | Use |
|---|---|---|
| `qi-default` | `gemini/gemini-3.8-flash` | Everything (`LLM_MODEL=qi-default`) |
| `qi-fallback` | `gemini/gemini-3.5-flash-lite` | Used automatically when `qi-default` keeps failing |

The gateway retries each call twice, then falls back. The API adds its own retry for transient errors and a validation retry when the answer does not match the expected schema.

To use another Gemini model, change `QI_PRIMARY_MODEL` or `QI_FALLBACK_MODEL` in `apps/llm-gateway/.env` and restart the gateway. Model names follow LiteLLM's `gemini/<model>` format.

## Adding or switching providers later

Add an entry to `model_list` in `config.yaml` with the provider's LiteLLM model name and its key from an environment variable, for example `anthropic/...` or `openai/...`, and point an alias at it. The API does not change. Keys for any provider stay in the gateway's `.env`.

## Privacy and limits

- `turn_off_message_logging` is on, so prompts and answers are not written to gateway logs.
- The gateway rejects any call without `LITELLM_MASTER_KEY`.
- Gemini free-tier keys have low rate limits. A 429 from Google is retried, then shown in the app as "The AI service is unavailable right now". AI jobs are capped per API process by `AI_JOB_CONCURRENCY`.

## Verify with a real call

With a real key in `apps/llm-gateway/.env` and the gateway running:

```bash
pnpm --filter @quality-intelligence/api test:smoke
```

This lists the aliases and runs a real requirement analysis, validated against the shared schema.
