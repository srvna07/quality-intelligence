# Integrations: GitHub and Azure DevOps

Both trackers are first-class and work the same way. Each is a connector behind one interface (`apps/api/src/integrations/connectors/connector.types.ts`), so sync, AI analysis, duplicate detection and bug raising share one engine. A project can connect any number of GitHub repositories and Azure DevOps projects, across organisations.

Connect them on the **Integrations** page (admins and QA leads).

## Tokens and permissions

Tokens are sent once to the API, checked against the service, then stored AES-256-GCM encrypted. They are never returned to the browser, never put in browser storage and never logged. Use the smallest permissions that work.

### GitHub

Use a **fine-grained personal access token** (Settings → Developer settings → Fine-grained tokens), limited to the repositories you want to connect:

| Repository permission | Access | Why |
|---|---|---|
| Metadata | Read | Required by GitHub; repository details |
| Issues | Read and write | Read issues, comments and sub-issues; write only to raise bugs. Read-only is enough if you never raise bugs |

A classic token with the `repo` scope (or `public_repo` for public repositories) also works. Issues must be enabled on the repository. For GitHub Enterprise Server, set `GITHUB_API_URL=https://HOST/api/v3`.

### Azure DevOps

Create a **personal access token** in User settings → Personal access tokens, scoped to the organisation:

| Scope | Access | Why |
|---|---|---|
| Work Items | Read and write | Read work items, comments and relations; write only to raise bugs. Read is enough if you never raise bugs |
| Project and Team | Read | List projects when connecting |

Organisation URL format: `https://dev.azure.com/{organisation}` (or `https://{organisation}.visualstudio.com`).

## Connecting

1. Choose **Connect GitHub** or **Connect Azure DevOps**.
2. Paste the token, then **Load repositories** or **Load projects** to pick from what the token can see.
3. Optional settings:
   - GitHub: labels added to raised bugs (default `bug`), and labels to limit sync.
   - Azure DevOps: work item types to sync (Epic, Feature, User Story, Product Backlog Item, Requirement, Task, Bug) and an area path to limit sync and new bugs to one team.
4. **Test connection** shows the account the token belongs to and its permissions, then **Save**.

Each card shows status, signed-in account, synced item count, last sync and last check. Actions: **Sync work items**, **Test connection**, **Edit** (changing the repository, project or token re-tests first), **Disconnect** (erases the stored token, keeps synced items), **Reconnect** (with a new token) and **Delete**.

## Sync

**Sync work items** fetches items and creates or updates requirements, keyed by integration and external id, so re-syncing never duplicates.

| Option | Effect |
|---|---|
| State | GitHub open, closed or all; Azure open or closed states |
| Changed since | Only items updated after a date |
| Specific ids | Fetch these issue numbers or work item ids only |
| Include comments | Up to 20 recent comments per item |
| Maximum items | Up to 500 per sync |

What is mapped:

| Field | GitHub | Azure DevOps |
|---|---|---|
| Type | Issue type, or labels such as `epic`, `story`, `task`, `bug` | Work item type |
| Description | Issue body above an "Acceptance criteria" heading | Description |
| Acceptance criteria | Section under an acceptance criteria heading, or task-list checkboxes | Acceptance Criteria field |
| Priority | Labels such as `priority: high`, `P1` | Priority 1 to 4 |
| State | open or closed | State |
| Relations | Sub-issues and `#123` mentions | Parent, child, related and other links |
| Labels | Labels | Tags |

Large backlogs are paged (GitHub `Link` headers, Azure batches of 200). Rate limits are respected: short `Retry-After` waits happen inline, long ones stop the sync with a clear message. Server errors are retried with backoff. Synced requirements are tagged with their source on the Requirements page and can be filtered by source.

## AI over synced work items

The same AI runs on items from either tracker or added by hand:

- **Work item assessment** (Traceability → Details): risk level and factors, acceptance criteria present and testable, issues and suggested criteria, defect signals, root cause hypotheses and recommendations.
- **Coverage and gap analysis**: which acceptance criteria are covered by scenarios and test cases; gaps can be added as draft scenarios.
- Requirement analysis, scenario and test case generation, test case review, failure investigation, insights.

## Raising bugs

Defects come from the failure investigation agent (as drafts) or are logged by hand. On the **Defects** page:

1. A QA lead or admin approves the draft.
2. **Check duplicates** searches the tracker and existing defects, and the AI ranks likely duplicates with a similarity score and reason.
3. **Raise bug** creates it in the chosen tracker (defaults to the one the requirement came from):
   - GitHub: an issue with the configured bug labels plus `severity: …` and `priority: …`, and a body with summary, steps, expected and actual results, the test case, run, and the source requirement (`#123` when in the same repository).
   - Azure DevOps: a Bug with Title, Repro Steps, Severity, Priority, tags, area path and a Related link to the source work item. If the process template has no Severity field, it is left out; if it has no Bug type, an Issue is created.
4. Or **Link existing** to attach an existing issue or work item instead.

The defect keeps the external id and link, so traceability runs from requirement to test to run to defect to tracker bug.

## Errors you may see

| Message | Meaning |
|---|---|
| rejected the credentials | Token wrong, expired or missing a permission (401, 403, or a sign-in redirect) |
| could not find that repository or project | Name wrong or not visible to the token |
| rate limit | Wait for the time shown, then sync again |
| could not be reached | Network or service outage; retried automatically first |

## Older Azure DevOps import

The original "Import from Azure DevOps" dialog on the Requirements page still works. It now uses the project's first Azure DevOps integration, and its connection data was moved into the integrations table by migration `20261221010000_integrations`.
