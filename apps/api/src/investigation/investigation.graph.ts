import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import type { FailureCategory } from '@quality-intelligence/shared/tokens';
import type {
  FailureTriageOutput,
  InvestigationTraceStep,
} from '@quality-intelligence/shared/types';

/** Everything the agent knows about the failed run before it reasons about it. */
export interface InvestigationEvidence {
  runStatus: 'failed' | 'error';
  testCase: { id: string; title: string; steps: unknown[] };
  requirement: { id: string; title: string; acceptanceCriteria: string[] } | null;
  scriptCode: string;
  failure: unknown;
  errorMessage: string | null;
  steps: unknown[];
  logTail: string;
  lastActions: unknown[];
  recentOutcomes: string[];
  flakinessScore: number;
  environmentBaseUrl: string;
}

export interface InvestigationInput {
  projectId: string;
  runId: string;
  allowHealing: boolean;
}

/** The side effects the graph may take; injected so the graph can be tested in isolation. */
export interface InvestigationTools {
  gatherEvidence(input: InvestigationInput): Promise<InvestigationEvidence>;
  triage(evidence: InvestigationEvidence): Promise<FailureTriageOutput>;
  proposeFix(input: InvestigationInput): Promise<{ proposalId: string }>;
  draftDefect(
    input: InvestigationInput,
    evidence: InvestigationEvidence,
    triage: FailureTriageOutput,
  ): Promise<{ defectId: string; title: string }>;
}

/** A flakiness score at or above this, with mixed history, overrides a low-confidence call. */
export const FLAKY_OVERRIDE_SCORE = 50;

const NODES = {
  gather: 'gather_evidence',
  triage: 'triage_failure',
  fix: 'propose_script_fix',
  defect: 'draft_defect',
  finalize: 'finalize',
} as const;

const append = <T>(left: T[], right: T[]) => left.concat(right);

const InvestigationState = Annotation.Root({
  input: Annotation<InvestigationInput>(),
  evidence: Annotation<InvestigationEvidence | null>({
    reducer: (_, next) => next,
    default: () => null,
  }),
  triage: Annotation<FailureTriageOutput | null>({
    reducer: (_, next) => next,
    default: () => null,
  }),
  proposalId: Annotation<string | null>({ reducer: (_, next) => next, default: () => null }),
  defectId: Annotation<string | null>({ reducer: (_, next) => next, default: () => null }),
  recommendations: Annotation<string[]>({ reducer: append, default: () => [] }),
  trace: Annotation<InvestigationTraceStep[]>({ reducer: append, default: () => [] }),
});

export type InvestigationState = typeof InvestigationState.State;

const step = (node: string, summary: string): InvestigationTraceStep[] => [
  { node, summary, at: new Date() },
];

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'unexpected error');

/**
 * The failure-investigation agent as a LangGraph state machine:
 *
 *   gather_evidence → triage_failure ─┬─ script issue ──→ propose_script_fix ─┐
 *                                     ├─ product defect → draft_defect ───────┼→ finalize
 *                                     └─ anything else ───────────────────────┘
 *
 * Every branch that changes something (a script fix, a defect) only creates a draft that a
 * person must approve, so the agent never changes a script or files a defect on its own.
 */
export function buildInvestigationGraph(tools: InvestigationTools) {
  return new StateGraph(InvestigationState)
    .addNode(NODES.gather, async (state) => {
      const evidence = await tools.gatherEvidence(state.input);
      return {
        evidence,
        trace: step(
          NODES.gather,
          `Read the failure, ${evidence.steps.length} step results, the log and ${evidence.recentOutcomes.length} recent runs (flakiness ${evidence.flakinessScore}/100).`,
        ),
      };
    })
    .addNode(NODES.triage, async (state) => {
      const evidence = state.evidence as InvestigationEvidence;
      let triage = await tools.triage(evidence);
      const mixedHistory = new Set(evidence.recentOutcomes).size > 1;
      // Deterministic guard: a low-confidence call on a demonstrably flaky script is flaky.
      if (
        triage.confidence === 'low' &&
        triage.category !== 'flaky' &&
        mixedHistory &&
        evidence.flakinessScore >= FLAKY_OVERRIDE_SCORE
      ) {
        triage = {
          ...triage,
          category: 'flaky',
          evidence: [
            ...triage.evidence,
            `Run history flips between outcomes (flakiness ${evidence.flakinessScore}/100)`,
          ],
        };
      }
      return {
        triage,
        trace: step(
          NODES.triage,
          `Classified as ${triage.category} with ${triage.confidence} confidence: ${triage.summary}`,
        ),
      };
    })
    .addNode(NODES.fix, async (state) => {
      try {
        const { proposalId } = await tools.proposeFix(state.input);
        return {
          proposalId,
          recommendations: [
            'Review the proposed script fix on the script page and approve or reject it.',
          ],
          trace: step(NODES.fix, 'Explored the app and drafted a script fix for approval.'),
        };
      } catch (error) {
        return {
          recommendations: ['Fix the script by hand: the automatic fix could not be drafted.'],
          trace: step(NODES.fix, `Could not draft a script fix: ${errorText(error)}`),
        };
      }
    })
    .addNode(NODES.defect, async (state) => {
      try {
        const { defectId, title } = await tools.draftDefect(
          state.input,
          state.evidence as InvestigationEvidence,
          state.triage as FailureTriageOutput,
        );
        return {
          defectId,
          recommendations: ['Review the drafted defect and confirm or dismiss it.'],
          trace: step(NODES.defect, `Drafted defect "${title}" for review.`),
        };
      } catch (error) {
        return {
          recommendations: ['Raise the defect by hand: the report could not be drafted.'],
          trace: step(NODES.defect, `Could not draft a defect: ${errorText(error)}`),
        };
      }
    })
    .addNode(NODES.finalize, async (state) => ({
      recommendations: (state.triage as FailureTriageOutput).recommendations,
      trace: step(NODES.finalize, 'Saved the investigation.'),
    }))
    .addEdge(START, NODES.gather)
    .addEdge(NODES.gather, NODES.triage)
    .addConditionalEdges(NODES.triage, (state) => routeAfterTriage(state), [
      NODES.fix,
      NODES.defect,
      NODES.finalize,
    ])
    .addEdge(NODES.fix, NODES.finalize)
    .addEdge(NODES.defect, NODES.finalize)
    .addEdge(NODES.finalize, END)
    .compile();
}

export function routeAfterTriage(state: Pick<InvestigationState, 'triage' | 'evidence' | 'input'>) {
  const category: FailureCategory | undefined = state.triage?.category;
  if (category === 'product_defect') return NODES.defect;
  // Healing replays the failed steps, which only makes sense for a test that failed (not errored).
  if (
    category === 'script_defect' &&
    state.input.allowHealing &&
    state.evidence?.runStatus === 'failed'
  ) {
    return NODES.fix;
  }
  return NODES.finalize;
}

export const INVESTIGATION_NODES = NODES;
