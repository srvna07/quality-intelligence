import { Module } from '@nestjs/common';
import { AiJobsModule } from '../ai-jobs/ai-jobs.module';
import { AiModule } from '../ai/ai.module';
import { ProjectsModule } from '../projects/projects.module';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { RequirementsModule } from '../requirements/requirements.module';
import { RequirementGenerationController } from './requirement-generation.controller';
import { TestCasesController } from './test-cases.controller';
import { TestDesignService } from './test-design.service';
import { TestScenariosController } from './test-scenarios.controller';

@Module({
  imports: [AiJobsModule, AiModule, ProjectsModule, RateLimitModule, RequirementsModule],
  controllers: [RequirementGenerationController, TestScenariosController, TestCasesController],
  providers: [TestDesignService],
  exports: [TestDesignService],
})
export class TestDesignModule {}
