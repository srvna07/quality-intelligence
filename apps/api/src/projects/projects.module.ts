import { Module } from '@nestjs/common';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { ProjectContextGuard } from './project-context';
import { ProjectAccessService } from './project-access.service';

@Module({
  controllers: [ProjectsController],
  providers: [ProjectsService, ProjectAccessService, ProjectContextGuard],
  exports: [ProjectsService, ProjectAccessService, ProjectContextGuard],
})
export class ProjectsModule {}
