import { Module } from '@nestjs/common';
import { RateLimitModule } from '../rate-limit/rate-limit.module';
import { AccountController, UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [RateLimitModule],
  controllers: [UsersController, AccountController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
