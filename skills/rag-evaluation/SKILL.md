---
name: RAG and Retrieval Quality Evaluation
description: "Evaluates retrieval-augmented generation: retrieval precision and recall, context relevance, answer faithfulness to retrieved sources, citations and freshness."
domain: ai-testing
category: AI quality
stages: [test-scenario-design, test-case-generation, quality-insights]
keywords: [rag, retrieval, embedding, vector, chunk, citation, faithfulness, recall, context, knowledge, search]
triggers: [rag, retrieval, knowledge base, vector search, embeddings, cites sources, semantic search]
dependsOn: [llm-output-evaluation]
inputs: [Knowledge sources, Question set with expected sources, Chunking and retrieval settings]
tools: [llm-gateway, pytest]
standards: ["Information retrieval metrics (precision at k, recall at k, MRR)", "NIST AI RMF"]
evaluation:
  - stage: test-scenario-design
    input: "The assistant answers from a knowledge base using vector search and must cite sources; evaluate retrieval quality."
---

# RAG and Retrieval Quality Evaluation

## Purpose
A RAG answer can only be as good as what was retrieved. Measuring retrieval and generation separately shows which part to fix.

## When to use
Use for assistants that answer from documents, semantic search features and any feature that grounds a model in retrieved context.

## Inputs
The knowledge sources, a question set with the sources that should answer each, and retrieval settings.

## Method
1. Build a question set covering common, rare, ambiguous and unanswerable questions, each labelled with the relevant documents.
2. Retrieval metrics: precision at k, recall at k and mean reciprocal rank against the labels.
3. Context relevance: share of retrieved chunks that are actually useful.
4. Faithfulness: every claim in the answer is supported by retrieved text; unsupported claims are hallucinations.
5. Citations point to the passages that support the claim.
6. Unanswerable questions get a clear "not found" rather than an invented answer.
7. Freshness: updated documents are reflected after re-indexing; deleted ones disappear; access controls filter what each user can retrieve.

## Techniques
- Labelled retrieval evaluation.
- Claim-level faithfulness checks.
- Access-filtered retrieval tests.

## Standards
Standard information retrieval metrics; NIST AI RMF measurement guidance.

## Tools
pytest harness; the LLM gateway for answer generation and model-graded faithfulness when configured.

## Output
Scenarios for retrieval, generation, freshness and access control; insights report the metrics per category.

## Quality checks
- Retrieval and generation are measured separately.
- Unanswerable questions are included.
- Access control is tested with two users.

## Error handling
If labels are missing, start with a small labelled set rather than unlabelled scoring.

## Security
Retrieval respects document permissions; test that one tenant cannot retrieve another's documents.

## Limitations
Small question sets give noisy metrics; grow them with real queries.

## Example
Recall at 5 is 0.92 but faithfulness 0.78: retrieval is fine, generation adds unsupported details; tighten the answer instructions.

## Anti-patterns
- Only judging final answers.
- No unanswerable questions in the set.
- Ignoring document permissions in retrieval.
