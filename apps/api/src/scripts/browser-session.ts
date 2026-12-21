import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { LlmToolDefinition } from '../ai/llm.types';
import { getConfig } from '../common/config/env.config';
import { childProcessEnv } from '../common/utils/child-env';
import {
  ALLOWED_ORIGIN_SEPARATOR,
  MCP_OUTPUT_DIR_NAME,
  BROWSER_VIEWPORT,
  MCP_CLIENT_NAME,
  MCP_CLIENT_VERSION,
  PLANNER_TOOLS,
} from './scripts.constants';

const PLAYWRIGHT_MCP_PACKAGE = '@playwright/mcp/package.json';
const PLAYWRIGHT_MCP_BIN = 'cli.js';

const mcpCliPath = () => join(dirname(require.resolve(PLAYWRIGHT_MCP_PACKAGE)), PLAYWRIGHT_MCP_BIN);

export interface BrowserToolResult {
  ok: boolean;
  text: string;
}

interface McpContent {
  type: string;
  text?: string;
}

export class BrowserSession {
  private constructor(
    private readonly client: Client,
    readonly tools: LlmToolDefinition[],
  ) {}

  static async start(allowedOrigins: string[]): Promise<BrowserSession> {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [
        mcpCliPath(),
        '--headless',
        '--isolated',
        '--browser',
        'chromium',
        '--viewport-size',
        BROWSER_VIEWPORT,
        '--image-responses',
        'omit',
        '--allowed-origins',
        allowedOrigins.join(ALLOWED_ORIGIN_SEPARATOR),
        '--output-dir',
        join(tmpdir(), MCP_OUTPUT_DIR_NAME),
      ],
      env: childProcessEnv({ PLAYWRIGHT_BROWSERS_PATH: getConfig().PLAYWRIGHT_BROWSERS_PATH }),
      stderr: 'ignore',
    });
    const client = new Client({ name: MCP_CLIENT_NAME, version: MCP_CLIENT_VERSION });
    await client.connect(transport);
    const { tools } = await client.listTools();
    const declarations = tools
      .filter((tool) => (PLANNER_TOOLS as readonly string[]).includes(tool.name))
      .map((tool) => ({
        name: tool.name,
        description: tool.description ?? tool.name,
        parameters: tool.inputSchema as Record<string, unknown>,
      }));
    return new BrowserSession(client, declarations);
  }

  async call(name: string, args: Record<string, unknown>): Promise<BrowserToolResult> {
    const result = await this.client.callTool({ name, arguments: args });
    const content = (result.content ?? []) as McpContent[];
    const text = content
      .filter((part) => part.type === 'text' && part.text)
      .map((part) => part.text)
      .join('\n');
    return { ok: !result.isError, text };
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}
