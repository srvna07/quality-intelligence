/** Text for the Skills Engine screens: dashboard, catalogue, detail, routing preview and admin. */
export const skillsMessages = {
  subtitle:
    'Testing knowledge the AI agents use. Each AI step loads its workflow skill plus the knowledge skills that fit the input.',
  tiles: {
    total: 'Skills',
    active: 'Active',
    executions: 'Uses in 30 days',
    successRate: 'Success rate',
    needsReview: 'Need attention',
    noRuns: 'No runs yet',
  },
  actions: {
    newSkill: 'New skill',
    import: 'Import',
    exportAll: 'Export all',
    preview: 'Test routing',
    export: 'Export',
    approve: 'Approve',
    reject: 'Reject',
  },
  filters: {
    search: 'Search skills',
    domain: 'Domain',
    kind: 'Type',
    status: 'Status',
    all: 'All',
    active: 'Active',
    inactive: 'Inactive',
    review: 'Needs review',
    empty: 'No skills match these filters.',
  },
  card: {
    quality: (score: number) => `Quality ${score}`,
    uses: (count: number) => (count === 1 ? '1 use' : `${count} uses`),
    pending: 'Waiting for review',
    project: 'Project skill',
  },
  panels: {
    needsReview: 'Needs attention',
    needsReviewEmpty: 'Nothing needs attention.',
    topUsed: 'Most used',
    topUsedEmpty: 'Skills are counted once AI steps run.',
    tools: 'Tools',
    evaluation: 'Routing evaluation',
    evaluationResult: (passed: number, cases: number) =>
      `${passed} of ${cases} routing samples pick their skill`,
    evaluationQuality: (average: number) => `Average quality ${average}`,
  },
  route: {
    title: 'Test skill routing',
    intro:
      'Paste a requirement or other input and pick a workflow step to see which skills the agent would load and why.',
    stage: 'Workflow step',
    text: 'Input',
    run: 'Show skills',
    agent: (agent: string) => `Agent: ${agent}`,
    considered: (count: number, chars: number) =>
      `${count} skills considered, ${chars.toLocaleString()} characters of guidance added`,
    none: 'No knowledge skill fits this input; the step runs with its workflow skill only.',
    requiredBy: (name: string) => `Added because ${name} depends on it`,
    score: (score: number) => `Score ${score}`,
  },
  create: {
    title: 'New knowledge skill',
    importTitle: 'Import a skill',
    importHint:
      'Imported skills are treated as untrusted. They wait for an admin to review them before any agent can use them.',
    chooseFile: 'Choose a SKILL.md file',
    scope: 'Who can use it',
    scopeShared: 'Shared with every project',
    scopeProject: 'Only this project',
    sharedReview: 'Shared skills from non-admins wait for an admin to approve them.',
    editorLabel: 'Skill markdown',
    save: 'Create skill',
    importSave: 'Import for review',
    template: `---
name: My skill
description: One sentence on what this skill helps the agent do.
domain: test-design
category: Custom
stages: [test-scenario-design, test-case-generation]
keywords: [keyword1, keyword2, keyword3, keyword4, keyword5, keyword6]
triggers: [a phrase from requirements, another phrase, a third phrase]
tools: [pytest]
standards: [Name the standard you apply]
evaluation:
  - stage: test-case-generation
    input: "A sample requirement that mentions a phrase from requirements."
---

# My skill

## Purpose
## When to use
## Inputs
## Method
1. First step.
## Techniques
## Standards
## Tools
## Output
## Quality checks
- First check.
## Error handling
## Security
## Limitations
## Example
## Anti-patterns
- First anti-pattern.
`,
  },
  detail: {
    overviewTab: 'Overview',
    usageTab: 'Usage',
    qualityTab: 'Quality',
    domain: 'Domain',
    category: 'Category',
    scope: 'Scope',
    stages: 'Used in these steps',
    agents: 'Agents',
    tools: 'Tools',
    standards: 'Standards applied',
    inputs: 'Inputs',
    keywords: 'Keywords',
    dependsOn: 'Depends on',
    usedBy: 'Used by',
    none: 'None',
    protected:
      'This skill ships with the platform. Edits from non-admins wait for an admin to approve them.',
    pendingReview: 'A newer version is waiting for an admin to review it.',
    savedForReview: 'Saved. An admin has to approve this version before AI steps use it.',
    executions: 'Executions',
    succeeded: 'Succeeded',
    failed: 'Failed',
    lastUsed: 'Last used',
    never: 'Never',
    recent: 'Recent executions',
    recentEmpty: 'This skill has not been used by an AI step yet.',
    role: { primary: 'Workflow skill', supporting: 'Supporting skill' },
    status: { loaded: 'Loaded', succeeded: 'Succeeded', failed: 'Failed' },
    score: 'Quality score',
    level: { ready: 'Ready', review: 'Needs review', incomplete: 'Incomplete' },
    sections: 'Sections',
    issues: 'What to improve',
    noIssues: 'No issues found.',
    findings: 'Content scan',
    noFindings: 'No risky content found.',
    evaluations: 'Routing samples',
    noEvaluations: 'This skill has no routing samples.',
    sampleSelected: (rank: number | null) => (rank ? `Picked (rank ${rank})` : 'Picked'),
    sampleMissed: 'Not picked',
    versionStatus: 'Status',
    versionStatusLabel: 'Outcome',
    by: (name: string) => `by ${name}`,
    reviewedBy: (name: string) => `reviewed by ${name}`,
  },
} as const;
