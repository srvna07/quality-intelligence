import { Module } from '@nestjs/common';
import { AiJobsModule } from '../ai-jobs/ai-jobs.module';
import { AiModule } from '../ai/ai.module';
import { ProjectsModule } from '../projects/projects.module';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { TestDesignModule } from '../test-design/test-design.module';
import { BrowserSessionFactory, ScriptPlannerService } from './script-planner.service';
import { ScriptsController } from './scripts.controller';
import { ScriptsService } from './scripts.service';

@Module({
  imports: [AiJobsModule, AiModule, ProjectsModule, RateLimitModule, TestDesignModule],
  controllers: [ScriptsController],
  providers: [ScriptsService, ScriptPlannerService, BrowserSessionFactory],
  exports: [ScriptsService],
})
export class ScriptsModule {}
