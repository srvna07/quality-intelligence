import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { z } from 'zod';
import {
  INTEGRATION_MESSAGES,
  INTEGRATIONS_CONTROLLER_PATH,
  PERMISSIONS,
} from '@quality-intelligence/shared/tokens';
import {
  containersInputSchema,
  createIntegrationInputSchema,
  reconnectInputSchema,
  syncInputSchema,
  testDraftInputSchema,
  updateIntegrationInputSchema,
  type ConnectionTestResult,
  type Integration,
  type ReconnectInput,
  type RemoteContainer,
  type SyncResult,
} from '@quality-intelligence/shared/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { IntegrationsService } from './integrations.service';

@ApiTags(INTEGRATIONS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: INTEGRATION_MESSAGES.notFound })
@ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: 'The tracker refused or failed' })
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(INTEGRATIONS_CONTROLLER_PATH)
export class IntegrationsController {
  constructor(private readonly integrations: IntegrationsService) {}

  @Get()
  @ApiOperation({ summary: 'GitHub and Azure DevOps connections of the selected project' })
  list(@ProjectContext() { projectId }: ProjectContextValue): Promise<Integration[]> {
    return this.integrations.list(projectId);
  }

  @Post()
  @RequirePermission(PERMISSIONS.projectsManage)
  @UseGuards(ThrottlerGuard)
  @ApiOperation({ summary: 'Connect a GitHub repository or Azure DevOps project; tests it first' })
  @ApiResponse({ status: HttpStatus.CREATED })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: INTEGRATION_MESSAGES.alreadyExists })
  create(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Body(new ZodValidationPipe(createIntegrationInputSchema))
    input: z.output<typeof createIntegrationInputSchema>,
  ): Promise<Integration> {
    return this.integrations.create(projectId, input);
  }

  @Post('test')
  @UseGuards(ThrottlerGuard)
  @RequirePermission(PERMISSIONS.projectsManage)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Test credentials before saving them' })
  testDraft(
    @Body(new ZodValidationPipe(testDraftInputSchema)) input: z.output<typeof testDraftInputSchema>,
  ): Promise<ConnectionTestResult> {
    return this.integrations.testDraft(input);
  }

  @Post('containers')
  @UseGuards(ThrottlerGuard)
  @RequirePermission(PERMISSIONS.projectsManage)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List the repositories or projects a token can see' })
  containers(
    @Body(new ZodValidationPipe(containersInputSchema))
    input: z.output<typeof containersInputSchema>,
  ): Promise<RemoteContainer[]> {
    return this.integrations.containers(input);
  }

  @Get(':integrationId')
  @ApiOperation({ summary: 'Get one integration' })
  get(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
  ): Promise<Integration> {
    return this.integrations.get(projectId, integrationId);
  }

  @Patch(':integrationId')
  @RequirePermission(PERMISSIONS.projectsManage)
  @ApiOperation({ summary: 'Rename, change settings or replace the token' })
  update(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
    @Body(new ZodValidationPipe(updateIntegrationInputSchema))
    input: z.output<typeof updateIntegrationInputSchema>,
  ): Promise<Integration> {
    return this.integrations.update(projectId, integrationId, input);
  }

  @Post(':integrationId/test')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Test the saved connection and record its status' })
  test(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
  ): Promise<ConnectionTestResult> {
    return this.integrations.test(projectId, integrationId);
  }

  @Post(':integrationId/sync')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Pull work items, with comments and links, into requirements' })
  @ApiResponse({ status: HttpStatus.TOO_MANY_REQUESTS, description: 'Tracker rate limit reached' })
  sync(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
    @Body(new ZodValidationPipe(syncInputSchema)) input: z.output<typeof syncInputSchema>,
  ): Promise<SyncResult> {
    return this.integrations.sync(projectId, integrationId, input);
  }

  @Post(':integrationId/disconnect')
  @RequirePermission(PERMISSIONS.projectsManage)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete the stored token and stop using the connection' })
  disconnect(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
  ): Promise<Integration> {
    return this.integrations.disconnect(projectId, integrationId);
  }

  @Post(':integrationId/reconnect')
  @RequirePermission(PERMISSIONS.projectsManage)
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Store a new token after testing it' })
  reconnect(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
    @Body(new ZodValidationPipe(reconnectInputSchema)) { token }: ReconnectInput,
  ): Promise<Integration> {
    return this.integrations.reconnect(projectId, integrationId, token);
  }

  @Delete(':integrationId')
  @RequirePermission(PERMISSIONS.projectsManage)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove the connection; synced requirements are kept' })
  remove(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
  ): Promise<void> {
    return this.integrations.remove(projectId, integrationId);
  }
}
