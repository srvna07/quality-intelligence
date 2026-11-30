import { BRAND_NAME } from '@quality-intelligence/shared/tokens';
import type { NavItemKey } from '@quality-intelligence/shared/tokens';

export const messages = {
  login: {
    title: 'Sign in',
    subtitle: `Sign in to continue to ${BRAND_NAME}`,
    emailLabel: 'Email',
    passwordLabel: 'Password',
    submit: 'Sign in',
    submitting: 'Signing in…',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
  },
  layout: {
    navigationLabel: 'Main navigation',
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    signOut: 'Sign out',
  },
  dashboard: {
    welcome: (name: string) => `Welcome, ${name}`,
  },
  placeholders: {
    dashboard: 'Quality insights for your test runs are on the way.',
    requirements:
      'Requirements and user stories from Azure DevOps, Jira or manual entry will appear here.',
    testScenarios: 'Test scenarios generated from your user stories will appear here.',
    testCases: 'AI-generated test cases for your scenarios will appear here.',
    testScripts: 'Playwright Python scripts generated from your test cases will appear here.',
    testRunner: 'Script runs and their live preview will appear here.',
  } satisfies Record<NavItemKey, string>,
  common: {
    loading: 'Loading',
  },
  errors: {
    network: 'Unable to reach the server. Check your connection and try again.',
    unexpected: 'Something went wrong. Please try again.',
  },
} as const;
