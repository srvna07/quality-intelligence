import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpStatus,
  Injectable,
  NotFoundException,
  createParamDecorator,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { PROJECT_CONTEXT_HEADERS, PROJECT_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { UserProfile } from '@quality-intelligence/shared/types';
import { AuditService } from '../audit/audit.service';
import { ProjectAccessService } from './project-access.service';
import { ProjectsService } from './projects.service';

export interface ProjectContextValue {
  projectId: string;
  environmentId: string;
}

type RequestWithContext = Request & { projectContext?: ProjectContextValue; user?: UserProfile };

const contextHeadersSchema = z.object({
  projectId: z.string().uuid(),
  environmentId: z.string().uuid(),
});

@Injectable()
export class ProjectContextGuard implements CanActivate {
  constructor(
    private readonly projects: ProjectsService,
    private readonly access: ProjectAccessService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithContext>();
    const parsed = contextHeadersSchema.safeParse({
      projectId: request.header(PROJECT_CONTEXT_HEADERS.project),
      environmentId: request.header(PROJECT_CONTEXT_HEADERS.environment),
    });
    if (!parsed.success) throw new BadRequestException(PROJECT_MESSAGES.contextMissing);

    const environment = await this.projects.findEnvironment(
      parsed.data.projectId,
      parsed.data.environmentId,
    );
    if (!environment) throw new NotFoundException(PROJECT_MESSAGES.contextInvalid);

    // Runs after JwtAuthGuard, so the user is known. Non-members are refused and audited.
    const { user } = request;
    if (!user || !(await this.access.canAccess(user, parsed.data.projectId))) {
      this.audit.record({
        action: 'ProjectContext.denied',
        userId: user?.id ?? null,
        projectId: parsed.data.projectId,
        method: request.method,
        route: request.route?.path ?? request.path,
        statusCode: HttpStatus.FORBIDDEN,
      });
      throw new ForbiddenException(PROJECT_MESSAGES.notMember);
    }

    request.projectContext = parsed.data;
    return true;
  }
}

export const ProjectContext = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): ProjectContextValue => {
    const { projectContext } = ctx.switchToHttp().getRequest<RequestWithContext>();
    if (!projectContext) throw new BadRequestException(PROJECT_MESSAGES.contextMissing);
    return projectContext;
  },
);
