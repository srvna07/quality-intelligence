import { execFile } from 'child_process';
import { accessSync, constants } from 'fs';
import { delimiter, join } from 'path';
import { promisify } from 'util';
import { Injectable, Logger } from '@nestjs/common';
import {
  SKILL_TOOL_LABELS,
  SKILL_TOOLS,
  type SkillTool,
  type SkillToolStatus,
} from '@quality-intelligence/shared/tokens';
import type { SkillToolAvailability } from '@quality-intelligence/shared/types';
import { getConfig } from '../common/config/env.config';

const run = promisify(execFile);
const CACHE_TTL_MS = 5 * 60 * 1000;
const PROBE_TIMEOUT_MS = 10000;

type Probe =
  | { type: 'python'; module: string }
  | { type: 'binary'; names: string[] }
  | { type: 'node'; module: string }
  | { type: 'custom' };

const PROBES: Record<SkillTool, Probe> = {
  playwright: { type: 'python', module: 'playwright' },
  pytest: { type: 'python', module: 'pytest' },
  requests: { type: 'python', module: 'requests' },
  selenium: { type: 'python', module: 'selenium' },
  newman: { type: 'binary', names: ['newman'] },
  k6: { type: 'binary', names: ['k6'] },
  jmeter: { type: 'binary', names: ['jmeter', 'jmeter.sh'] },
  'owasp-zap': { type: 'custom' },
  'axe-core': { type: 'node', module: 'axe-core' },
  lighthouse: { type: 'binary', names: ['lighthouse'] },
  appium: { type: 'binary', names: ['appium'] },
  sql: { type: 'custom' },
  'llm-gateway': { type: 'custom' },
};

const PYTHON_CHECK =
  'import importlib.util, sys; print(",".join(m for m in sys.argv[1:] if importlib.util.find_spec(m)))';

/** Looks for an executable on PATH without running it. */
export function onPath(names: string[], path = process.env.PATH ?? ''): boolean {
  return path
    .split(delimiter)
    .filter(Boolean)
    .some((dir) =>
      names.some((name) => {
        try {
          accessSync(join(dir, name), constants.X_OK);
          return true;
        } catch {
          return false;
        }
      }),
    );
}

const result = (
  tool: SkillTool,
  status: SkillToolStatus,
  detail: string,
): SkillToolAvailability => ({
  id: tool,
  name: SKILL_TOOL_LABELS[tool],
  status,
  detail,
});

/**
 * Registry of the testing tools skills can use. Each tool is probed on the server (Python
 * module in the runner, executable on PATH, Node module, or configuration), never assumed.
 * Security tools also need an explicit, host-limited authorisation in the configuration.
 */
@Injectable()
export class SkillToolsService {
  private readonly logger = new Logger(SkillToolsService.name);
  private cache: { at: number; tools: SkillToolAvailability[] } | null = null;

  async list(): Promise<SkillToolAvailability[]> {
    if (this.cache && Date.now() - this.cache.at < CACHE_TTL_MS) return this.cache.tools;
    const tools = await this.probeAll();
    this.cache = { at: Date.now(), tools };
    return tools;
  }

  async statusMap(): Promise<Map<SkillTool, SkillToolAvailability>> {
    return new Map((await this.list()).map((tool) => [tool.id, tool]));
  }

  private async probeAll(): Promise<SkillToolAvailability[]> {
    const config = getConfig();
    const pythonModules = SKILL_TOOLS.flatMap((tool) => {
      const probe = PROBES[tool];
      return probe.type === 'python' ? [probe.module] : [];
    });
    const installed = await this.pythonModules(config.RUNNER_PYTHON, pythonModules);

    return SKILL_TOOLS.map((tool) => {
      const probe = PROBES[tool];
      switch (probe.type) {
        case 'python':
          return installed.has(probe.module)
            ? result(tool, 'available', 'Installed in the test runner')
            : result(
                tool,
                'not_installed',
                `Install the ${probe.module} package in the test runner`,
              );
        case 'binary':
          return onPath(probe.names)
            ? result(tool, 'available', 'Found on the server PATH')
            : result(tool, 'not_installed', `${probe.names[0]} is not on the server PATH`);
        case 'node':
          return this.nodeModule(probe.module)
            ? result(tool, 'available', 'Installed with the API')
            : result(tool, 'not_installed', `The ${probe.module} package is not installed`);
        case 'custom':
          return this.custom(tool);
      }
    });
  }

  private custom(tool: SkillTool): SkillToolAvailability {
    const config = getConfig();
    if (tool === 'llm-gateway') {
      return config.LLM_BASE_URL
        ? result(tool, 'available', 'LLM_BASE_URL is set')
        : result(tool, 'not_configured', 'Set LLM_BASE_URL to the LiteLLM gateway');
    }
    if (tool === 'owasp-zap') {
      if (!config.ZAP_API_URL)
        return result(tool, 'not_configured', 'Set ZAP_API_URL to a ZAP daemon');
      if (!config.SECURITY_TESTING_ENABLED || config.SECURITY_TESTING_ALLOWED_HOSTS.length === 0) {
        return result(
          tool,
          'not_authorised',
          'Set SECURITY_TESTING_ENABLED=true and SECURITY_TESTING_ALLOWED_HOSTS to the hosts you own',
        );
      }
      return result(
        tool,
        'available',
        `Allowed hosts: ${config.SECURITY_TESTING_ALLOWED_HOSTS.join(', ')}`,
      );
    }
    return result(tool, 'not_configured', 'No test database connection is configured for skills');
  }

  private nodeModule(name: string): boolean {
    try {
      require.resolve(name);
      return true;
    } catch {
      return false;
    }
  }

  private async pythonModules(python: string, modules: string[]): Promise<Set<string>> {
    try {
      const { stdout } = await run(python, ['-c', PYTHON_CHECK, ...modules], {
        timeout: PROBE_TIMEOUT_MS,
      });
      return new Set(stdout.trim().split(',').filter(Boolean));
    } catch (error) {
      this.logger.warn(`Could not check runner Python modules: ${(error as Error).message}`);
      return new Set();
    }
  }
}
