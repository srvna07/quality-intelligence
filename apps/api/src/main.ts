import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { JsonLogger } from './common/logging/json-logger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { getConfig } from './common/config/env.config';
import {
  JSON_LOG_FORMAT,
  LISTEN_HOST,
  SWAGGER_DESCRIPTION,
  SWAGGER_PATH,
  SWAGGER_TITLE,
  SWAGGER_VERSION,
} from './common/constants';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const config = getConfig();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  if (config.LOG_FORMAT === JSON_LOG_FORMAT) app.useLogger(new JsonLogger());
  configureApp(app);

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
