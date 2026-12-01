import {
  Controller,
  Get,
  HttpStatus,
  ServiceUnavailableException,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { existsSync } from 'fs';
import { HEALTH_PATH, HEALTH_READY_PATH } from '@quality-intelligence/shared/tokens';
import type { Readiness } from '@quality-intelligence/shared/types';
import { getConfig } from '../common/config/env.config';
import { PrismaService } from '../prisma/prisma.service';

type HealthStatus = Readiness['status'];

const OK: HealthStatus = 'ok';
const ERROR: HealthStatus = 'error';

@ApiTags(HEALTH_PATH)
@Controller({ path: HEALTH_PATH, version: VERSION_NEUTRAL })
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness: the process is up' })
  @ApiResponse({ status: HttpStatus.OK })
  live(): { status: HealthStatus } {
    return { status: OK };
  }

  @Get(HEALTH_READY_PATH)
  @ApiOperation({ summary: 'Readiness: database, runner and browsers are available' })
  @ApiResponse({ status: HttpStatus.OK })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE })
  async ready(): Promise<Readiness> {
    const config = getConfig();
    const database = await this.prisma.$queryRaw`SELECT 1`
      .then((): HealthStatus => OK)
      .catch((): HealthStatus => ERROR);
    const checks = {
      database,
      runner: existsSync(config.RUNNER_PYTHON) ? OK : ERROR,
      browsers: existsSync(config.PLAYWRIGHT_BROWSERS_PATH) ? OK : ERROR,
    };
    const result: Readiness = {
      status: Object.values(checks).every((check) => check === OK) ? OK : ERROR,
      checks,
    };
    if (result.status !== OK) throw new ServiceUnavailableException(result);
    return result;
  }
}
