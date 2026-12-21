import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway } from '@nestjs/websockets';
import type { IncomingMessage } from 'http';
import { WebSocket } from 'ws';
import {
  ACTIVE_RUN_STATUSES,
  LIVE_RUNS_SOCKET_PATH,
  LIVE_SOCKET_RUN_PARAM,
  LIVE_SOCKET_TOKEN_PARAM,
  RUN_MESSAGES,
} from '@quality-intelligence/shared/tokens';
import type { RunEvent } from '@quality-intelligence/shared/types';
import { getJwtOptions } from '../common/config/jwt.config';
import { errorSummary } from '../common/utils/error-summary.util';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../projects/project-access.service';
import type { JwtPayload } from '../auth/jwt.strategy';
import { RunEventsHub } from './run-events.hub';
import { RunnerService } from './runner.service';
import { SOCKET_BACKLOG_LOG_LINES, SOCKET_CLOSE_POLICY, SOCKET_URL_BASE } from './runs.constants';

@WebSocketGateway({ path: LIVE_RUNS_SOCKET_PATH })
export class LiveRunsGateway implements OnGatewayConnection {
  private readonly logger = new Logger(LiveRunsGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly runner: RunnerService,
    private readonly hub: RunEventsHub,
    private readonly access: ProjectAccessService,
  ) {}

  async handleConnection(client: WebSocket, request: IncomingMessage): Promise<void> {
    const params = new URL(request.url ?? '', SOCKET_URL_BASE).searchParams;
    const runId = params.get(LIVE_SOCKET_RUN_PARAM);
    const user = await this.authorize(params.get(LIVE_SOCKET_TOKEN_PARAM));
    const found = runId && user ? await this.findRun(runId) : null;
    // A live run is only streamed to members of the run's project.
    const run =
      found && user && (await this.access.canAccess(user, found.projectId)) ? found : null;
    if (!run) {
      client.close(SOCKET_CLOSE_POLICY, RUN_MESSAGES.socketUnauthorized);
      return;
    }

    const send = (event: RunEvent) => {
      if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(event));
    };
    const unsubscribe = this.hub.subscribe(run.id, send);
    client.on('close', unsubscribe);

    send({ type: 'status', status: run.status });
    const live = this.runner.liveState(run.id);
    if (live) {
      live.logs.slice(-SOCKET_BACKLOG_LOG_LINES).forEach((line) => send({ type: 'log', line }));
      live.steps.forEach((step) => send({ type: 'step', step }));
      live.artifacts.forEach((artifact) => send({ type: 'artifact', artifact }));
      if (live.lastFrame) send({ type: 'frame', data: live.lastFrame });
    } else if (!ACTIVE_RUN_STATUSES.includes(run.status)) {
      send({ type: 'done', status: run.status });
    }
  }

  private async authorize(token: string | null) {
    if (!token) return null;
    try {
      const { secret, issuer } = getJwtOptions();
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, { secret, issuer });
      const user = await this.prisma.user.findFirst({
        where: { id: payload.sub, deletedAt: null },
        select: { id: true, role: true },
      });
      return user;
    } catch (error) {
      this.logger.warn(`Live socket rejected (${errorSummary(error)})`);
      return null;
    }
  }

  private findRun(runId: string) {
    return this.prisma.testRun
      .findUnique({ where: { id: runId }, select: { id: true, status: true, projectId: true } })
      .catch(() => null);
  }
}
