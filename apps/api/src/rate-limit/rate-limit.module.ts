import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { API_ERROR_MESSAGES } from '@quality-intelligence/shared/tokens';
import { RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_TTL_MS } from '../common/constants';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: RATE_LIMIT_TTL_MS, limit: RATE_LIMIT_MAX_REQUESTS }],
      errorMessage: API_ERROR_MESSAGES.tooManyRequests,
    }),
  ],
  exports: [ThrottlerModule],
})
export class RateLimitModule {}
