import { Module } from '@nestjs/common';
import { ApprovalsService } from './approvals.service';
import { ReleaseReadinessService } from './release-readiness.service';
import { AiJobsModule } from '../ai-jobs/ai-jobs.module';
import { AiModule } from '../ai/ai.module';
import { ProjectsModule } from '../projects/projects.module';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { RequirementsModule } from '../requirements/requirements.module';
import { TestDesignModule } from '../test-design/test-design.module';
import { CoverageService } from './coverage.service';
import { InsightsService } from './insights.service';
import { QualityController } from './quality.controller';
import { ReviewService } from './review.service';
import { TraceabilityService } from './traceability.service';

@Module({
  imports: [
    AiJobsModule,
    AiModule,
    ProjectsModule,
    RateLimitModule,
    RequirementsModule,
    TestDesignModule,
  ],
  controllers: [QualityController],
  providers: [
    TraceabilityService,
    CoverageService,
    ReviewService,
    InsightsService,
    ReleaseReadinessService,
    ApprovalsService,
  ],
  exports: [TraceabilityService, InsightsService, ReleaseReadinessService],
})
export class QualityModule {}
