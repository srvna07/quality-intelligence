import { Module } from '@nestjs/common';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import { ProjectContextGuard } from './project-context';

@Module({
  controllers: [ProjectsController],
  providers: [ProjectsService, ProjectContextGuard],
  exports: [ProjectsService, ProjectContextGuard],
})
export class ProjectsModule {}
