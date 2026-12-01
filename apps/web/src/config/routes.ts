export const CATCH_ALL_PATH = '*';

export const TEST_DESIGN_PARAMS = {
  requirement: 'requirementId',
  scenario: 'scenarioId',
} as const;

export const SCRIPT_TABS = ['code', 'versions', 'healing', 'exploration'] as const;
export type ScriptTab = (typeof SCRIPT_TABS)[number];
export const SCRIPT_TAB_PARAM = 'tab';
