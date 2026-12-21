import { Global, Module } from '@nestjs/common';
import { RbacBootstrapService } from './rbac-bootstrap.service';
import { RbacService } from './rbac.service';

/** Central authorisation, available everywhere so every guard and service checks the same way. */
@Global()
@Module({
  providers: [RbacService, RbacBootstrapService],
  exports: [RbacService],
})
export class RbacModule {}
