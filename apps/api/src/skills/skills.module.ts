import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { SkillCatalogService } from './skill-catalog.service';
import { SkillExecutionService } from './skill-execution.service';
import { SkillToolsService } from './skill-tools.service';
import { SkillsController } from './skills.controller';
import { SkillsService } from './skills.service';

@Module({
  imports: [ProjectsModule],
  controllers: [SkillsController],
  providers: [SkillsService, SkillCatalogService, SkillExecutionService, SkillToolsService],
  exports: [SkillsService, SkillCatalogService, SkillExecutionService, SkillToolsService],
})
export class SkillsModule {}
