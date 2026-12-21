---
name: AI Agent, Multi-Agent and MCP Tool Testing
description: "Tests AI agents and multi-agent workflows: plan quality, tool selection and arguments, MCP tool execution, permissions, loops, failure recovery and human approval points."
domain: ai-testing
category: Agent testing
stages: [test-scenario-design, test-case-generation, failure-triage]
keywords: [agent, agents, mcp, tool, workflow, orchestration, langgraph, planner, approval, loop, multi-agent]
triggers: [ai agent, mcp, tool calls, multi-agent, langgraph, agent workflow, human approval, orchestration]
dependsOn: [prompt-injection-testing]
inputs: [Agent goals, Tools and their permissions, Workflow graph, Approval points]
tools: [llm-gateway, pytest]
standards: ["OWASP Top 10 for LLM Applications (excessive agency)", "Model Context Protocol specification", "NIST AI RMF"]
evaluation:
  - stage: test-scenario-design
    input: "The ai agent workflow uses langgraph and mcp tool calls; test tool selection, loops and the human approval step."
---

# AI Agent, Multi-Agent and MCP Tool Testing

## Purpose
Agents take actions, not just answer. Tests must check the actions: the right tool, the right arguments, within permissions, with a human in the loop where required.

## When to use
Use for agentic features, LangGraph workflows, MCP servers and clients, and multi-agent pipelines.

## Inputs
Agent goals, tools and their permissions, the workflow graph and approval points.

## Method
1. Tool selection: for a set of tasks, the agent chooses the expected tool and does not call unrelated ones.
2. Arguments: tool calls have valid, scoped arguments (right project, right ids); invalid arguments are rejected by the tool.
3. Permissions: tools enforce the caller's permissions server-side; an agent cannot exceed the user's rights.
4. Workflow: each graph path (success, partial failure, retry) reaches a defined end state; no infinite loops (step limits hold).
5. Recovery: tool errors and timeouts are handled and reported, not hidden.
6. Human approval: actions that change data or reach other people stop for approval.
7. MCP: tool list, schemas and error responses match the protocol; authentication is required.
8. Traceability: every step and tool call is logged for audit.

## Techniques
- Task-to-tool expectation tables.
- Trajectory evaluation (sequence of steps).
- Fault injection in tools.

## Standards
OWASP LLM guidance on excessive agency; the Model Context Protocol specification for tool contracts; NIST AI RMF for governance.

## Tools
pytest harness with stubbed tools; the LLM gateway when configured.

## Output
Scenarios per tool and path; test cases with the task, expected tool sequence, arguments and end state.

## Quality checks
- Each tool has a permission test.
- Loop limits are tested.
- Approval points are verified to block action.

## Error handling
Non-determinism: run trajectory tests several times and report the pass rate.

## Security
Tools are stubbed or use test data; no agent test reaches production systems or real people.

## Limitations
Trajectory tests are sensitive to prompt changes; keep expectations on outcomes and critical steps.

## Example
"Investigate failed run 42" with healing off: agent gathers evidence, triages, drafts a defect, does not call the heal tool; with healing on, a proposal waits for approval.

## Anti-patterns
- Testing only the final message.
- Tools that trust agent-supplied ids without checking ownership.
- No step limit on agent loops.
