import type { PastelKey } from '../theme/palette';
import { API_BASE_PATH } from './api';

export const TEST_SCRIPTS_CONTROLLER_PATH = 'test-scripts';
export const TEST_SCRIPT_ENDPOINTS = {
  generate: 'generate',
  versions: 'versions',
  heal: 'heal',
  healing: 'healing',
  approve: 'approve',
  reject: 'reject',
} as const;

const SCRIPTS_API_PATH = `${API_BASE_PATH}/${TEST_SCRIPTS_CONTROLLER_PATH}`;

export const TEST_SCRIPT_API_ROUTES = {
  list: SCRIPTS_API_PATH,
  generate: `${SCRIPTS_API_PATH}/${TEST_SCRIPT_ENDPOINTS.generate}`,
  detail: (scriptId: string) => `${SCRIPTS_API_PATH}/${scriptId}`,
  versions: (scriptId: string) =>
    `${SCRIPTS_API_PATH}/${scriptId}/${TEST_SCRIPT_ENDPOINTS.versions}`,
  heal: (scriptId: string) => `${SCRIPTS_API_PATH}/${scriptId}/${TEST_SCRIPT_ENDPOINTS.heal}`,
  proposals: (scriptId: string) =>
    `${SCRIPTS_API_PATH}/${scriptId}/${TEST_SCRIPT_ENDPOINTS.healing}`,
  approveProposal: (scriptId: string, proposalId: string) =>
    `${SCRIPTS_API_PATH}/${scriptId}/${TEST_SCRIPT_ENDPOINTS.healing}/${proposalId}/${TEST_SCRIPT_ENDPOINTS.approve}`,
  rejectProposal: (scriptId: string, proposalId: string) =>
    `${SCRIPTS_API_PATH}/${scriptId}/${TEST_SCRIPT_ENDPOINTS.healing}/${proposalId}/${TEST_SCRIPT_ENDPOINTS.reject}`,
} as const;

export const testScriptDetailRoute = (scriptId: string) => `/test-scripts/${scriptId}`;

export const SCRIPT_SOURCES = ['generated', 'healed', 'manual'] as const;
export type ScriptSource = (typeof SCRIPT_SOURCES)[number];

export const SCRIPT_SOURCE_LABELS: Record<ScriptSource, string> = {
  generated: 'AI generated',
  healed: 'AI healed',
  manual: 'Edited by hand',
};

export const SCRIPT_SOURCE_ACCENTS: Record<ScriptSource, PastelKey> = {
  generated: 'lavender',
  healed: 'mint',
  manual: 'sky',
};

export const PROPOSAL_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  pending: 'Waiting for review',
  approved: 'Applied',
  rejected: 'Rejected',
};

export const CREDENTIAL_PLACEHOLDERS = {
  username: '{{TEST_USERNAME}}',
  password: '{{TEST_PASSWORD}}',
} as const;

export const SCRIPT_CODE_MAX_LENGTH = 200000;
export const SCRIPT_CHANGE_NOTE_MAX_LENGTH = 500;

export const SCRIPT_MESSAGES = {
  notFound: 'Test script not found',
  versionNotFound: 'Script version not found',
  proposalNotFound: 'Healing proposal not found',
  proposalClosed: 'This proposal was already reviewed',
  testCaseNotApproved: 'Approve the test case before generating a script.',
  codeRequired: 'Script code is required',
  codeTooLong: `Script code must be at most ${SCRIPT_CODE_MAX_LENGTH} characters`,
  changeNoteTooLong: `Change note must be at most ${SCRIPT_CHANGE_NOTE_MAX_LENGTH} characters`,
  runNotFailed: 'Only failed runs can be healed.',
  runNotFound: 'Test run not found',
  browserUnavailable:
    'The browser automation service could not start. Check that Playwright browsers are installed.',
  sleepNotAllowed: 'Generated scripts must not use fixed sleeps.',
  assertionRequired:
    'The script must check the expected results with at least one expect(...) assertion on what the exploration observed.',
  stepRequired: 'Wrap each test case step in a with step("...") block.',
  environmentBlocked: (status: number, baseUrl: string) =>
    `${baseUrl} answered HTTP ${status} to the test browser, so there was nothing to explore and no script was written. The site may block automated browsers; use an environment that allows them or check the URL.`,
  busy: 'A script generation or healing is already running for this item.',
} as const;
