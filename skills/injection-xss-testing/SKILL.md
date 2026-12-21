---
name: Injection and Cross-Site Scripting Testing
description: Tests input handling for SQL, NoSQL, command and template injection and stored, reflected and DOM cross-site scripting, using safe, non-destructive probes.
domain: security
category: Input validation
stages: [test-case-generation, test-scenario-design, test-case-review]
keywords: [injection, sql, xss, script, sanitise, escaping, encoding, input, validation, payload]
triggers: [search box, comment, free text, rich text, query parameter, filter, html, markdown, input field]
inputs: [Input fields and parameters, Where values are rendered or stored]
tools: [playwright, requests, owasp-zap]
standards: ["OWASP Top 10 A03 Injection", "OWASP WSTG input validation tests", "OWASP XSS and SQL Injection Prevention Cheat Sheets"]
evaluation:
  - stage: test-case-generation
    input: "Users can post a comment in free text and use the search box with a query parameter; results render the html."
---

# Injection and Cross-Site Scripting Testing

## Purpose
Injection and XSS let attackers run their code in your database, server or users' browsers. Each input that reaches an interpreter or a page needs a safe-handling check.

## When to use
Use for free-text fields, search and filter parameters, rich text and markdown, file names, and any value rendered back to users.

## Inputs
The fields and parameters, and where each value is stored and rendered.

## Method
1. Map data flow: input, storage, and every place the value is displayed or used in a query or command.
2. SQL and NoSQL: probe with harmless syntax-breaking values (a single quote, a closing bracket) and check for errors or behaviour change; never use destructive statements.
3. XSS: submit a benign marker such as `<b>qi-xss-test</b>` or `"><svg onload=console.log('qi')>` and check it is shown as text, not rendered or executed, in every display location.
4. Check contexts: HTML body, attributes, JavaScript strings, URLs; encoding must match the context.
5. Rich text: allowed tags are sanitised by an allow-list; event handlers and javascript: URLs are removed.
6. Verify Content-Security-Policy reduces impact if something slips through.

## Techniques
- Data flow mapping from source to sink.
- Context-specific probes.
- Stored versus reflected versus DOM checks.

## Standards
OWASP Top 10 A03, the WSTG input validation tests and the OWASP prevention cheat sheets (parameterised queries, contextual output encoding).

## Tools
Playwright to check rendering and console execution; requests for API inputs; OWASP ZAP active scan only when configured and authorised.

## Output
Test cases per input and sink with the probe, the location checked and the expected safe result.

## Quality checks
- Every display location of stored input is checked.
- Probes are non-destructive.
- Expected results say "displayed as text" or "refused", not "no error".

## Error handling
A database error message in a response is itself a finding (information exposure) even if injection fails.

## Security
Use benign markers only. Only test environments you own; production and third-party systems are out of scope.

## Limitations
Manual probes find common cases; complex injection needs specialist testing.

## Example
Comment `<b>qi-xss-test</b>` appears with the tags visible as text on the post page, the admin moderation list and the email notification.

## Anti-patterns
- Checking only the page where the input was entered.
- Using destructive SQL payloads.
- Relying on client-side validation as protection.
