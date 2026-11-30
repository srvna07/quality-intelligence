import { NestFactory } from '@nestjs/core';
import { Logger, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { API_DEFAULT_VERSION, API_GLOBAL_PREFIX } from '@quality-intelligence/shared/tokens';
import { AppModule } from './app.module';
import { getConfig } from './common/config/env.config';
import {
  LISTEN_HOST,
  SWAGGER_DESCRIPTION,
  SWAGGER_PATH,
  SWAGGER_TITLE,
  SWAGGER_VERSION,
} from './common/constants';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const config = getConfig();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.enableShutdownHooks();
  app.use(helmet());
  app.setGlobalPrefix(API_GLOBAL_PREFIX);
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: API_DEFAULT_VERSION });
  app.enableCors({ origin: config.CORS_ORIGIN, credentials: true });

  if (config.SWAGGER_ENABLED) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle(SWAGGER_TITLE)
      .setDescription(SWAGGER_DESCRIPTION)
      .setVersion(SWAGGER_VERSION)
      .addBearerAuth()
      .build();
    SwaggerModule.setup(SWAGGER_PATH, app, SwaggerModule.createDocument(app, swaggerConfig));
  }

  await app.listen(config.PORT, LISTEN_HOST);
  logger.log(`${SWAGGER_TITLE} running on port ${config.PORT}`);
  logger.log(`CORS origin: ${config.CORS_ORIGIN}`);
  if (config.SWAGGER_ENABLED) logger.log(`Swagger docs at /${SWAGGER_PATH}`);
}

bootstrap();
