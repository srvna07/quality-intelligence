import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { LiveRunsGateway } from './live-runs.gateway';
import { RunEventsHub } from './run-events.hub';
import { RunnerService } from './runner.service';
import { RunsController } from './runs.controller';
import { RunsService } from './runs.service';

@Module({
  imports: [AuthModule, ProjectsModule, RateLimitModule],
  controllers: [RunsController],
  providers: [RunsService, RunnerService, RunEventsHub, LiveRunsGateway],
  exports: [RunsService],
})
export class RunsModule {}
