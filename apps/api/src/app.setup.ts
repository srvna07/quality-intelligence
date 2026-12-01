import { VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { WsAdapter } from '@nestjs/platform-ws';
import helmet from 'helmet';
import {
  API_DEFAULT_VERSION,
  API_GLOBAL_PREFIX,
  HEALTH_PATH,
} from '@quality-intelligence/shared/tokens';
import { getConfig } from './common/config/env.config';

export function configureApp(app: NestExpressApplication): NestExpressApplication {
  app.enableShutdownHooks();
  app.useWebSocketAdapter(new WsAdapter(app));
  app.use(helmet());
  app.setGlobalPrefix(API_GLOBAL_PREFIX, { exclude: [HEALTH_PATH, `${HEALTH_PATH}/(.*)`] });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: API_DEFAULT_VERSION });
  app.enableCors({ origin: getConfig().CORS_ORIGIN, credentials: true });
  return app;
}
