---
name: LLM Regression, Latency and Cost Evaluation
description: Compares models and prompt versions on a fixed evaluation set for quality, latency, token use and cost, and gates changes on regressions.
domain: ai-testing
category: AI operations
stages: [quality-insights, test-scenario-design]
keywords: [model, comparison, regression, latency, tokens, cost, prompt, version, benchmark, budget]
triggers: [model upgrade, switch model, prompt change, token cost, ai latency, compare models, ai budget]
dependsOn: [llm-output-evaluation]
inputs: [Evaluation set, Model and prompt versions, Usage and cost data]
tools: [llm-gateway, pytest]
standards: ["NIST AI RMF (measure and manage)", "ISO/IEC 42001"]
evaluation:
  - stage: quality-insights
    input: "Before the model upgrade, compare models on quality, ai latency and token cost against the ai budget."
---

# LLM Regression, Latency and Cost Evaluation

## Purpose
Prompt edits and model switches change quality, speed and cost at once. A fixed evaluation set makes the trade-off visible before release.

## When to use
Use before changing a model, a prompt or a skill version, and periodically to watch drift and cost.

## Inputs
The evaluation set, the model and prompt versions to compare, and usage and cost data.

## Method
1. Freeze an evaluation set with scoring from LLM Output Quality and Hallucination Evaluation.
2. Run each candidate (model or prompt version) on the set, several times for variance.
3. Record quality scores, schema validity, retries, latency (p50, p95), tokens in and out, and estimated cost per task.
4. Compare against the current version; define gates (quality not lower by more than 2 points, schema validity at least 99%, cost within budget).
5. Report the trade-off and recommend.
6. After release, compare production metrics (AI job success rate, retries, cost) with the evaluation.

## Techniques
- A/B comparison on a frozen set.
- Gating thresholds.
- Cost per successful task.

## Standards
NIST AI RMF "measure" and "manage" functions; ISO/IEC 42001 change management for AI systems.

## Tools
pytest harness via the LLM gateway; Quality Intelligence AI Activity for production usage, retries and cost.

## Output
Insights summarise quality, latency, token and cost changes with a recommendation; scenarios define the comparison runs.

## Quality checks
- Comparisons use the same set and settings.
- Variance is reported.
- Gates are defined before running.

## Error handling
If price data is not configured, report tokens and say cost is unknown.

## Security
Evaluation data contains no real personal data.

## Limitations
Small sets miss rare regressions; keep adding failed production cases.

## Example
Flash model versus Flash-Lite: quality -1.5, p95 latency -40%, cost -55%, schema validity 99.6%; recommend Flash-Lite for coverage analysis, keep Flash for script generation.

## Anti-patterns
- Switching models after trying a few prompts by hand.
- Comparing averages without variance.
- Ignoring retries, which hide failures and add cost.
