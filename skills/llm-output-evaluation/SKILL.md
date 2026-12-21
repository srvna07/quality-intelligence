---
name: LLM Output Quality and Hallucination Evaluation
description: Evaluates AI-generated output for correctness, groundedness, completeness, format validity and consistency, using reference cases, rubrics and structured output validation.
domain: ai-testing
category: AI quality
stages: [test-scenario-design, test-case-generation, test-case-review, quality-insights]
keywords: [llm, hallucination, grounded, rubric, evaluation, structured, json, schema, accuracy, faithfulness, ai]
triggers: [llm, ai generated, chatbot, hallucination, model output, structured output, json schema, ai feature, generative]
inputs: [AI feature and its task, Reference cases, Output schema, Quality criteria]
tools: [llm-gateway, pytest]
standards: ["NIST AI Risk Management Framework (AI RMF 1.0)", "ISO/IEC 42001 AI management system", "ISO/IEC 25059 quality model for AI systems"]
evaluation:
  - stage: test-scenario-design
    input: "The AI generated summary from the chatbot must not hallucinate facts and must return structured output matching the json schema."
---

# LLM Output Quality and Hallucination Evaluation

## Purpose
LLM features fail differently from code: plausible but wrong answers, missing parts, and drift between runs. Evaluation needs reference cases and rubrics, not single assertions.

## When to use
Use for any feature that generates text, classifications or structured data with a language model, including Quality Intelligence's own AI steps.

## Inputs
The AI feature and its task, reference cases with expected properties, the output schema and the quality criteria.

## Method
1. Build a reference set of 20 to 100 representative inputs, including edge cases, with expected properties (facts that must appear, facts that must not, labels).
2. Validate structure: every output parses and matches the schema; count failures and retries.
3. Correctness: compare extracted facts with the reference; for classification use precision and recall.
4. Groundedness: every claim traces to the input or supplied context; flag unsupported claims as hallucinations.
5. Completeness and relevance against a rubric scored 1 to 5 per criterion, with written anchors for each score.
6. Consistency: run each case several times at the production temperature and measure variation.
7. Combine automatic checks with model-graded rubrics, and calibrate the grader against human ratings on a sample.

## Techniques
- Reference (golden) set evaluation.
- Rubric scoring with anchors.
- Groundedness checks against source text.
- Repeat-run consistency.

## Standards
NIST AI RMF calls for measuring validity and reliability; ISO/IEC 42001 sets management system requirements for AI; ISO/IEC 25059 extends quality models to AI systems.

## Tools
pytest for schema and fact checks; the LLM gateway for model-graded rubrics when configured.

## Output
Scenarios per quality dimension; test cases with input, expected properties and scoring rules; insights report pass rates per dimension.

## Quality checks
- Structural validity is measured over the whole set.
- Hallucination checks compare against source text.
- Model-graded scores are calibrated against humans.

## Error handling
If the model is unavailable, keep the reference set and checks ready, and state no evaluation ran.

## Security
Reference sets contain no real personal data.

## Limitations
Rubrics and graders have their own bias; a sample of human review stays necessary.

## Example
Requirement analysis step: 40 reference requirements; 100% schema validity; 3 outputs invent a business rule not in the input (hallucination rate 7.5%), flagged for prompt improvement.

## Anti-patterns
- Judging an AI feature from three hand-picked examples.
- Exact string matching on free text.
- Using the same model, unmodified, as the only judge of itself.
