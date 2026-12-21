---
name: Form, File Upload and Download Testing
description: Tests forms end to end (validation, required fields, defaults, submission, resubmission) and file transfers (types, sizes, names, malicious files, downloads and their content).
domain: ui-automation
category: Browser functional testing
stages: [test-case-generation, playwright-python-script, test-scenario-design]
keywords: [form, field, submit, validation, upload, download, file, attachment, csv, pdf]
triggers: [upload, download, attachment, file size, form submission, required field, csv export, pdf]
dependsOn: [negative-testing]
inputs: [Form fields and rules, Allowed file types and sizes, Export formats]
tools: [playwright, pytest]
standards: ["WCAG 2.2 forms guidance (labels and errors)", OWASP File Upload Cheat Sheet]
evaluation:
  - stage: test-case-generation
    input: "Users upload an attachment up to 10 MB in PDF format and can download the CSV export after form submission."
---

# Form, File Upload and Download Testing

## Purpose
Forms and files are where users give the system data. They need correct validation, clear errors and safe handling of whatever arrives.

## When to use
Use for any form, file upload or download/export feature.

## Inputs
Form fields and their rules, allowed file types and sizes, and export formats.

## Method
1. Form: required fields, formats, defaults, field dependencies and cross-field rules; errors appear next to fields and are announced.
2. Submission: success state, double-submit protection, retained values after an error, and what happens after back navigation.
3. Upload: each allowed type, a disallowed type, a file renamed to a wrong extension, the size limit and just over it, an empty file, long and non-Latin file names.
4. Upload safety: the server checks type by content, stores outside the web root, and serves downloads with safe headers.
5. Download: the file arrives with the right name and type, and its content matches what was exported (parse CSV or read the PDF text).
6. Automate with set_input_files for uploads and expect_download for downloads.

## Techniques
- Field partitions and boundaries.
- Malicious file cases (double extensions, mismatched content).
- Content verification of downloads.

## Standards
WCAG 2.2 requires labels, error identification and error suggestions for forms; the OWASP File Upload Cheat Sheet lists upload controls.

## Tools
Playwright set_input_files and expect_download; pytest to parse downloaded files.

## Output
Test cases per field rule and per file case, including the test files needed and how to verify download content.

## Quality checks
- Each limit has an at-limit and over-limit case.
- Downloads are verified by content, not only by existence.
- Error messages are tied to their fields.

## Error handling
If allowed types or limits are unknown, test common cases and record questions.

## Security
Use harmless test files (EICAR test string for antivirus checks) rather than real malware.

## Limitations
Server-side scanning behaviour may only be observable in logs.

## Example
Upload 10 MB PDF: accepted; 10.1 MB: refused with a size message; "invoice.pdf.exe": refused; export CSV: header row and 3 data rows matching the table.

## Anti-patterns
- Checking only that a download started.
- Using real customer files as test files.
- Testing validation only in the browser, not the server.
