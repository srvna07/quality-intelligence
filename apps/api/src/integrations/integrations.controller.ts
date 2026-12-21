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
  type IntegrationProvider,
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
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { PROVIDER_MANAGE_PERMISSION, RbacService } from '../rbac/rbac.service';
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
  constructor(
    private readonly integrations: IntegrationsService,
    private readonly rbac: RbacService,
  ) {}

  /** Resource-level check: the provider's own permission, on top of the route's permission. */
  private async assertProvider(
    user: UserProfile,
    projectId: string,
    provider: IntegrationProvider,
    replacesCredentials = false,
  ): Promise<void> {
    await this.rbac.assert(user, PROVIDER_MANAGE_PERMISSION[provider], projectId);
    if (replacesCredentials)
      await this.rbac.assert(user, 'integration-credentials:manage', projectId);
  }

  private async providerOf(projectId: string, integrationId: string) {
    return (await this.integrations.get(projectId, integrationId)).provider;
  }

  @RequirePermission('integrations:view')
  @Get()
  @ApiOperation({ summary: 'GitHub and Azure DevOps connections of the selected project' })
  list(@ProjectContext() { projectId }: ProjectContextValue): Promise<Integration[]> {
    return this.integrations.list(projectId);
  }

  @RequirePermission('integrations:configure', 'integration-credentials:manage')
  @Post()
  @UseGuards(ThrottlerGuard)
  @ApiOperation({ summary: 'Connect a GitHub repository or Azure DevOps project; tests it first' })
  @ApiResponse({ status: HttpStatus.CREATED })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: INTEGRATION_MESSAGES.alreadyExists })
  async create(
    @CurrentUser() user: UserProfile,
    @ProjectContext() { projectId }: ProjectContextValue,
    @Body(new ZodValidationPipe(createIntegrationInputSchema))
    input: z.output<typeof createIntegrationInputSchema>,
  ): Promise<Integration> {
    await this.assertProvider(user, projectId, input.provider);
    return this.integrations.create(projectId, input);
  }

  @RequirePermission('integrations:configure')
  @Post('test')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Test credentials before saving them' })
  async testDraft(
    @CurrentUser() user: UserProfile,
    @ProjectContext() { projectId }: ProjectContextValue,
    @Body(new ZodValidationPipe(testDraftInputSchema)) input: z.output<typeof testDraftInputSchema>,
  ): Promise<ConnectionTestResult> {
    await this.assertProvider(user, projectId, input.provider);
    return this.integrations.testDraft(input);
  }

  @RequirePermission('integrations:configure', 'integration-credentials:manage')
  @Post('containers')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List the repositories or projects a token can see' })
  async containers(
    @CurrentUser() user: UserProfile,
    @ProjectContext() { projectId }: ProjectContextValue,
    @Body(new ZodValidationPipe(containersInputSchema))
    input: z.output<typeof containersInputSchema>,
  ): Promise<RemoteContainer[]> {
    await this.assertProvider(user, projectId, input.provider);
    return this.integrations.containers(input);
  }

  @RequirePermission('integrations:view')
  @Get(':integrationId')
  @ApiOperation({ summary: 'Get one integration' })
  get(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
  ): Promise<Integration> {
    return this.integrations.get(projectId, integrationId);
  }

  @RequirePermission('integrations:configure')
  @Patch(':integrationId')
  @ApiOperation({ summary: 'Rename, change settings or replace the token' })
  async update(
    @CurrentUser() user: UserProfile,
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
    @Body(new ZodValidationPipe(updateIntegrationInputSchema))
    input: z.output<typeof updateIntegrationInputSchema>,
  ): Promise<Integration> {
    const provider = await this.providerOf(projectId, integrationId);
    await this.assertProvider(user, projectId, provider, Boolean(input.token));
    return this.integrations.update(projectId, integrationId, input);
  }

  @RequirePermission('integrations:view')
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

  @RequirePermission('integrations:view', 'requirements:create')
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

  @RequirePermission('integrations:disconnect')
  @Post(':integrationId/disconnect')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete the stored token and stop using the connection' })
  async disconnect(
    @CurrentUser() user: UserProfile,
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
  ): Promise<Integration> {
    await this.assertProvider(user, projectId, await this.providerOf(projectId, integrationId));
    return this.integrations.disconnect(projectId, integrationId);
  }

  @RequirePermission('integrations:configure')
  @Post(':integrationId/reconnect')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Store a new token after testing it' })
  async reconnect(
    @CurrentUser() user: UserProfile,
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
    @Body(new ZodValidationPipe(reconnectInputSchema)) { token }: ReconnectInput,
  ): Promise<Integration> {
    const provider = await this.providerOf(projectId, integrationId);
    await this.assertProvider(user, projectId, provider, true);
    return this.integrations.reconnect(projectId, integrationId, token);
  }

  @RequirePermission('integrations:disconnect')
  @Delete(':integrationId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove the connection; synced requirements are kept' })
  async remove(
    @CurrentUser() user: UserProfile,
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('integrationId', ParseUUIDPipe) integrationId: string,
  ): Promise<void> {
    await this.assertProvider(user, projectId, await this.providerOf(projectId, integrationId));
    return this.integrations.remove(projectId, integrationId);
  }
}
