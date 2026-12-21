import { Module } from '@nestjs/common';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { AccountController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [RateLimitModule],
  controllers: [AccountController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
