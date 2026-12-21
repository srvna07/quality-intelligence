---
name: Microservices and Event-Driven Testing
description: Tests services that communicate through queues and events, covering ordering, duplicates, retries, dead letters, eventual consistency and schema evolution of messages.
domain: api
category: Distributed systems
stages: [test-scenario-design, test-case-generation, failure-triage]
keywords: [microservice, event, queue, message, kafka, rabbitmq, broker, consumer, producer, eventual, saga]
triggers: [event, message queue, kafka, rabbitmq, sqs, publish, subscribe, eventually consistent, dead letter, saga]
dependsOn: [integration-testing]
inputs: [Event catalogue, Producers and consumers, Delivery guarantees]
tools: [pytest]
standards: ["ISTQB system integration testing", "CloudEvents specification", "Enterprise integration patterns"]
evaluation:
  - stage: test-scenario-design
    input: "The order service publishes an OrderPlaced event to Kafka; the email and inventory consumers subscribe. Failed messages go to a dead letter queue."
---

# Microservices and Event-Driven Testing

## Purpose
Asynchronous systems fail in ways synchronous tests miss: lost, duplicated or reordered messages, and data that is only eventually consistent.

## When to use
Use when features publish or consume events, use message brokers, or span several services with sagas.

## Inputs
The event catalogue, producers and consumers, and delivery guarantees (at least once, at most once).

## Method
1. Producer tests: the right event with the right schema is published once per business action.
2. Consumer tests: valid events are processed; invalid ones go to the dead letter queue with a reason.
3. Duplicates: delivering the same event twice has the effect of once (idempotent consumer).
4. Ordering: out-of-order events (cancelled before created) are handled as designed.
5. Failure and retry: consumer crashes and broker outages lead to retries without data loss.
6. Eventual consistency: assert with polling and a time limit, never with fixed sleeps.
7. Schema evolution: old consumers tolerate new optional fields.

## Techniques
- Contract tests for event schemas.
- Duplicate and reorder injection.
- Polling assertions with timeouts.

## Standards
CloudEvents standardises event metadata; enterprise integration patterns describe idempotent receivers, dead letter channels and sagas.

## Tools
pytest with a test broker or in-memory replacement; containerised brokers in CI.

## Output
Scenarios per event flow and failure mode; test cases name the injected condition and the expected end state.

## Quality checks
- Every consumer has duplicate and invalid-message tests.
- Asynchronous assertions use polling with limits.
- Dead letter handling is verified.

## Error handling
Without a test broker, test producer and consumer logic in isolation and record the end-to-end gap.

## Security
Events must not carry secrets or more personal data than consumers need.

## Limitations
Timing-dependent defects may need repeated runs or chaos testing to appear.

## Example
OrderPlaced delivered twice: inventory reserved once, one email sent. Malformed event: dead-lettered with reason "missing orderId".

## Anti-patterns
- sleep(5) before every assertion.
- Assuming exactly-once delivery.
- Testing only the happy event path.
