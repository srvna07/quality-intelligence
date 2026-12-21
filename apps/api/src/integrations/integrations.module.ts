import { Module } from '@nestjs/common';
import { AiJobsModule } from '../ai-jobs/ai-jobs.module';
import { AiModule } from '../ai/ai.module';
import { DefectsModule } from '../defects/defects.module';
import { ProjectsModule } from '../projects/projects.module';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { RequirementsModule } from '../requirements/requirements.module';
import { AzureDevOpsController } from './azure-devops-legacy/azure-devops.controller';
import { AzureDevOpsService } from './azure-devops-legacy/azure-devops.service';
import { AzureDevOpsConnector } from './connectors/azure-devops.connector';
import { GithubConnector } from './connectors/github.connector';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { WorkItemIntelligenceController } from './work-item-intelligence.controller';
import { WorkItemIntelligenceService } from './work-item-intelligence.service';

@Module({
  imports: [
    AiJobsModule,
    AiModule,
    DefectsModule,
    ProjectsModule,
    RateLimitModule,
    RequirementsModule,
  ],
  controllers: [IntegrationsController, WorkItemIntelligenceController, AzureDevOpsController],
  providers: [
    IntegrationsService,
    WorkItemIntelligenceService,
    AzureDevOpsService,
    GithubConnector,
    AzureDevOpsConnector,
  ],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}
