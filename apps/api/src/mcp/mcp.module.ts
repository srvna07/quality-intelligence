import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { DefectsModule } from '../defects/defects.module';
import { InvestigationModule } from '../investigation/investigation.module';
import { QualityModule } from '../quality/quality.module';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { RequirementsModule } from '../requirements/requirements.module';
import { RunsModule } from '../runs/runs.module';
import { SkillsModule } from '../skills/skills.module';
import { McpController } from './mcp.controller';
import { McpServerFactory } from './mcp-server.factory';
import { McpTokenGuard } from './mcp-token.guard';

@Module({
  imports: [
    DefectsModule,
    InvestigationModule,
    ProjectsModule,
    QualityModule,
    RateLimitModule,
    RequirementsModule,
    RunsModule,
    SkillsModule,
  ],
  controllers: [McpController],
  providers: [McpServerFactory, McpTokenGuard],
})
export class McpModule {}
