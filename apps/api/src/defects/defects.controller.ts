import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { DEFECTS_CONTROLLER_PATH, QUALITY_MESSAGES } from '@quality-intelligence/shared/tokens';
import {
  defectInputSchema,
  defectListQuerySchema,
  defectStatusInputSchema,
  defectUpdateSchema,
  type Defect,
  type DefectStatusInput,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { DefectsService } from './defects.service';

@ApiTags(DEFECTS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: QUALITY_MESSAGES.defectNotFound })
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(DEFECTS_CONTROLLER_PATH)
export class DefectsController {
  constructor(private readonly defects: DefectsService) {}

  @RequirePermission('defects:view')
  @Get()
  @ApiOperation({ summary: 'List defects, newest first, optionally by status or severity' })
  list(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Query(new ZodValidationPipe(defectListQuerySchema))
    query: z.output<typeof defectListQuerySchema>,
  ): Promise<Defect[]> {
    return this.defects.list(projectId, query);
  }

  @RequirePermission('defects:create')
  @Post()
  @ApiOperation({ summary: 'Raise a defect by hand; it starts open' })
  @ApiResponse({ status: HttpStatus.CREATED })
  create(
    @ProjectContext() { projectId }: ProjectContextValue,
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(defectInputSchema)) data: z.output<typeof defectInputSchema>,
  ): Promise<Defect> {
    return this.defects.create(projectId, data, user.id);
  }

  @RequirePermission('defects:view')
  @Get(':defectId')
  @ApiOperation({ summary: 'Get a defect' })
  get(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('defectId', ParseUUIDPipe) defectId: string,
  ): Promise<Defect> {
    return this.defects.get(projectId, defectId);
  }

  @RequirePermission('defects:edit')
  @Patch(':defectId')
  @ApiOperation({ summary: 'Edit a defect' })
  update(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('defectId', ParseUUIDPipe) defectId: string,
    @Body(new ZodValidationPipe(defectUpdateSchema)) data: z.output<typeof defectUpdateSchema>,
  ): Promise<Defect> {
    return this.defects.update(projectId, defectId, data);
  }

  @RequirePermission('defects:approve')
  @Post(':defectId/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Confirm, dismiss, resolve or reopen a defect (QA lead or admin)',
  })
  setStatus(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('defectId', ParseUUIDPipe) defectId: string,
    @Body(new ZodValidationPipe(defectStatusInputSchema)) { status }: DefectStatusInput,
  ): Promise<Defect> {
    return this.defects.setStatus(projectId, defectId, status);
  }
}
