import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { EmailService } from './email.service';
import { EmployeesController } from './employees.controller';
import { EmployeesService } from './employees.service';
import { InvitationAcceptController, InvitationsController } from './invitations.controller';
import { InvitationsService } from './invitations.service';
import { OrganizationController } from './organization.controller';
import { OrganizationService } from './organization.service';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

/** Organisation, roles, employees, invitations and email delivery. */
@Module({
  imports: [ProjectsModule, RateLimitModule],
  controllers: [
    OrganizationController,
    RolesController,
    EmployeesController,
    InvitationAcceptController,
    InvitationsController,
  ],
  providers: [
    OrganizationService,
    RolesService,
    EmployeesService,
    InvitationsService,
    EmailService,
  ],
  exports: [OrganizationService, EmailService],
})
export class OrganizationModule {}
