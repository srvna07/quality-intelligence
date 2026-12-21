import { All, Controller, HttpStatus, Logger, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiExcludeController } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import type { UserProfile } from '@quality-intelligence/shared/types';
import { getConfig } from '../common/config/env.config';
import { errorSummary } from '../common/utils/error-summary.util';
import { McpServerFactory } from './mcp-server.factory';
import { McpTokenGuard } from './mcp-token.guard';
import { AnyMember } from '../auth/permissions.guard';

export const MCP_PATH = 'mcp';

/**
 * Streamable HTTP endpoint for MCP clients, stateless: each request gets a fresh server and
 * transport, so nothing is shared between clients and any API instance can answer.
 */
@ApiExcludeController()
@ApiBearerAuth()
@UseGuards(ThrottlerGuard, McpTokenGuard)
@Controller(MCP_PATH)
export class McpController {
  private readonly logger = new Logger(McpController.name);

  constructor(private readonly factory: McpServerFactory) {}

  // Each MCP tool checks the caller's permissions itself (see McpServerFactory).
  @AnyMember()
  @All()
  async handle(@Req() request: Request, @Res() response: Response): Promise<void> {
    if (!getConfig().MCP_SERVER_ENABLED) {
      response.status(HttpStatus.NOT_FOUND).end();
      return;
    }
    const server = this.factory.create((request as Request & { user: UserProfile }).user);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    response.on('close', () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(request, response, request.body);
    } catch (error) {
      this.logger.error(`MCP request failed (${errorSummary(error)})`);
      if (!response.headersSent) {
        response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal error' },
          id: null,
        });
      }
    }
  }
}
