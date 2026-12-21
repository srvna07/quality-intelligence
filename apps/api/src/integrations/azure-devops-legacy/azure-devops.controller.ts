import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  AZURE_DEVOPS_CONTROLLER_PATH,
  AZURE_DEVOPS_ENDPOINTS,
  REQUIREMENT_MESSAGES,
} from '@quality-intelligence/shared/tokens';
import {
  azureConnectionInputSchema,
  azureImportSchema,
  type AzureConnection,
  type AzureConnectionData,
  type AzureImportInput,
  type AzureImportResult,
} from '@quality-intelligence/shared/types';
import { RequirePermission } from '../../auth/permissions.guard';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../../projects/project-context';
import {
  AzureConnectionDto,
  AzureConnectionInputDto,
  AzureImportDto,
  AzureImportResultDto,
} from '../../requirements/dto/requirement.dto';
import { AzureDevOpsService } from './azure-devops.service';

@ApiTags(AZURE_DEVOPS_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(AZURE_DEVOPS_CONTROLLER_PATH)
export class AzureDevOpsController {
  constructor(private readonly azure: AzureDevOpsService) {}

  @RequirePermission('integrations:view')
  @Get(AZURE_DEVOPS_ENDPOINTS.connection)
  @ApiOperation({ summary: 'Get the Azure DevOps connection for the selected project' })
  @ApiResponse({ status: HttpStatus.OK, type: AzureConnectionDto })
  getConnection(@ProjectContext() { projectId }: ProjectContextValue): Promise<AzureConnection> {
    return this.azure.getConnection(projectId);
  }

  @RequirePermission(
    'integrations:configure',
    'azure-devops:manage',
    'integration-credentials:manage',
  )
  @Put(AZURE_DEVOPS_ENDPOINTS.connection)
  @ApiOperation({ summary: 'Save the Azure DevOps connection; the PAT is stored encrypted' })
  @ApiBody({ type: AzureConnectionInputDto })
  @ApiResponse({ status: HttpStatus.OK, type: AzureConnectionDto })
  saveConnection(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Body(new ZodValidationPipe(azureConnectionInputSchema)) data: AzureConnectionData,
  ): Promise<AzureConnection> {
    return this.azure.saveConnection(projectId, data);
  }

  @RequirePermission('requirements:create')
  @Post(AZURE_DEVOPS_ENDPOINTS.import)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Import user stories by WIQL query or work item IDs' })
  @ApiBody({ type: AzureImportDto })
  @ApiResponse({ status: HttpStatus.OK, type: AzureImportResultDto })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: REQUIREMENT_MESSAGES.azureRejected })
  import(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Body(new ZodValidationPipe(azureImportSchema)) input: AzureImportInput,
  ): Promise<AzureImportResult> {
    return this.azure.import(projectId, input);
  }
}
