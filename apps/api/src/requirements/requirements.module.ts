import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { AzureDevOpsController } from './azure-devops/azure-devops.controller';
import { AzureDevOpsService } from './azure-devops/azure-devops.service';
import { RequirementsController } from './requirements.controller';
import { RequirementsService } from './requirements.service';

@Module({
  imports: [ProjectsModule],
  controllers: [RequirementsController, AzureDevOpsController],
  providers: [RequirementsService, AzureDevOpsService],
  exports: [RequirementsService],
})
export class RequirementsModule {}
