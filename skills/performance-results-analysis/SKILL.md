---
name: Performance Results Analysis and Bottlenecks
description: Interprets load test results (percentiles, throughput, errors, saturation) against objectives, finds bottlenecks across application, database and infrastructure, and reports clearly.
domain: performance
category: Performance engineering
stages: [quality-insights, failure-triage]
keywords: [bottleneck, saturation, percentile, throughput, cpu, memory, database, latency, degradation, leak, gc]
triggers: [load test results, bottleneck, high cpu, memory leak, response time degraded, p95 increased, throughput dropped]
inputs: [Load test results, Server metrics, Objectives, Previous baseline]
tools: [k6, jmeter]
standards: ["ISTQB Performance Testing (analysis and reporting)", "USE method (utilisation, saturation, errors)"]
evaluation:
  - stage: quality-insights
    input: "Load test results: p95 increased from 400 ms to 2.5 s after 300 users, CPU at 95% on the database, throughput dropped."
---

# Performance Results Analysis and Bottlenecks

## Purpose
Numbers only help when they lead to a decision: does it meet the objective, and if not, what is the bottleneck and what fixes it.

## When to use
Use after any performance test, and when production metrics show degradation.

## Inputs
Load test results, server metrics, the objectives and the previous baseline.

## Method
1. Compare each objective with the measured percentile and error rate: pass, fail, or inconclusive.
2. Find the knee: the load where latency rises sharply or throughput stops growing.
3. Apply the USE method per resource (CPU, memory, connections, threads, disk, network): utilisation, saturation, errors.
4. Correlate the knee with the first saturated resource; that is the likely bottleneck.
5. Check for endurance problems: memory growth, rising latency over time, connection leaks.
6. Report: verdict, bottleneck with evidence, recommended next action, and the risk if released as is.

## Techniques
- Knee-point analysis.
- USE method.
- Baseline comparison.

## Standards
ISTQB Performance Testing covers analysis and reporting; the USE method is a widely used systematic approach to bottlenecks.

## Tools
k6 and JMeter result files and dashboards, together with server monitoring.

## Output
Insights state the verdict per objective, the bottleneck and the recommendation; triage classifies performance failures with evidence.

## Quality checks
- Each verdict cites the measured value against the target.
- The bottleneck is supported by a saturated resource.
- Recommendations are specific.

## Error handling
If server metrics are missing, say the bottleneck cannot be confirmed and list what to collect next time.

## Security
Reports must not include tokens or personal data from request logs.

## Limitations
Correlation is not causation; confirm bottlenecks with a targeted test after the fix.

## Example
Knee at 300 users; database CPU at 95% with one query taking 70% of time; recommend an index on orders(customer_id, created_at) and rerun at 500 users.

## Anti-patterns
- "Performance is fine" with no objective.
- Blaming the application when the load generator was saturated.
- Ignoring errors because latency looked good.
