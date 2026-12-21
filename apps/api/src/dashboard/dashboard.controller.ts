import { Controller, Get, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  DASHBOARD_CONTROLLER_PATH,
  DASHBOARD_ENDPOINTS,
} from '@quality-intelligence/shared/tokens';
import type { DashboardSummary } from '@quality-intelligence/shared/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { DashboardService } from './dashboard.service';
import { RequirePermission } from '../auth/permissions.guard';

@ApiTags(DASHBOARD_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(DASHBOARD_CONTROLLER_PATH)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @RequirePermission('dashboard:view')
  @Get(DASHBOARD_ENDPOINTS.summary)
  @ApiOperation({ summary: 'Pipeline counts, coverage, pass rate, flaky and failing tests' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Summary for the selected project' })
  summary(@ProjectContext() { projectId }: ProjectContextValue): Promise<DashboardSummary> {
    return this.dashboard.summary(projectId);
  }
}
