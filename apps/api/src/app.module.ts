import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { CryptoModule } from './common/crypto/crypto.module';
import { RequestIdMiddleware } from './common/logging/request-id.middleware';
import { AiJobsModule } from './ai-jobs/ai-jobs.module';
import { AuditModule } from './audit/audit.module';
import { RbacModule } from './rbac/rbac.module';
import { AuthModule } from './auth/auth.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { DefectsModule } from './defects/defects.module';
import { InvestigationModule } from './investigation/investigation.module';
import { QualityModule } from './quality/quality.module';
import { AiModule } from './ai/ai.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { UsersModule } from './users/users.module';
import { OrganizationModule } from './organization/organization.module';
import { McpModule } from './mcp/mcp.module';
import { HealthController } from './health/health.controller';
import { ProjectsModule } from './projects/projects.module';
import { RequirementsModule } from './requirements/requirements.module';
import { RunsModule } from './runs/runs.module';
import { ScriptsModule } from './scripts/scripts.module';
import { SkillsModule } from './skills/skills.module';
import { TestDesignModule } from './test-design/test-design.module';

const ALL_ROUTES = '*';

@Module({
  imports: [
    PrismaModule,
    CryptoModule,
    AuditModule,
    RbacModule,
    AiJobsModule,
    AuthModule,
    ProjectsModule,
    RequirementsModule,
    SkillsModule,
    TestDesignModule,
    ScriptsModule,
    RunsModule,
    DashboardModule,
    AiModule,
    QualityModule,
    DefectsModule,
    InvestigationModule,
    IntegrationsModule,
    UsersModule,
    OrganizationModule,
    McpModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes(ALL_ROUTES);
  }
}
