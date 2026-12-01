import type { LoggerService, LogLevel } from '@nestjs/common';
import { currentRequestId } from './request-context';

type Level = Extract<LogLevel, 'log' | 'error' | 'warn' | 'debug' | 'verbose' | 'fatal'>;

const LEVEL_NAMES: Record<Level, string> = {
  log: 'info',
  error: 'error',
  warn: 'warn',
  debug: 'debug',
  verbose: 'verbose',
  fatal: 'fatal',
};

const ERROR_LEVELS: Level[] = ['error', 'fatal'];

export class JsonLogger implements LoggerService {
  log(message: unknown, context?: string) {
    this.write('log', message, context);
  }

  error(message: unknown, stackOrContext?: string, context?: string) {
    const hasStack = context !== undefined;
    this.write(
      'error',
      message,
      hasStack ? context : stackOrContext,
      hasStack ? stackOrContext : undefined,
    );
  }

  warn(message: unknown, context?: string) {
    this.write('warn', message, context);
  }

  debug(message: unknown, context?: string) {
    this.write('debug', message, context);
  }

  verbose(message: unknown, context?: string) {
    this.write('verbose', message, context);
  }

  fatal(message: unknown, context?: string) {
    this.write('fatal', message, context);
  }

  private write(level: Level, message: unknown, context?: string, stack?: string) {
    const entry = {
      time: new Date().toISOString(),
      level: LEVEL_NAMES[level],
      context,
      requestId: currentRequestId() ?? undefined,
      message: message instanceof Error ? message.message : message,
      stack,
    };
    const stream = ERROR_LEVELS.includes(level) ? process.stderr : process.stdout;
    stream.write(`${JSON.stringify(entry)}\n`);
  }
}
