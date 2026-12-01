import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  createParamDecorator,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { PROJECT_CONTEXT_HEADERS, PROJECT_MESSAGES } from '@quality-intelligence/shared/tokens';
import { ProjectsService } from './projects.service';

export interface ProjectContextValue {
  projectId: string;
  environmentId: string;
}

type RequestWithContext = Request & { projectContext?: ProjectContextValue };

const contextHeadersSchema = z.object({
  projectId: z.string().uuid(),
  environmentId: z.string().uuid(),
});

@Injectable()
export class ProjectContextGuard implements CanActivate {
  constructor(private readonly projects: ProjectsService) {}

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
