import { Controller, Get, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AI_CONTROLLER_PATH } from '@quality-intelligence/shared/tokens';
import type { AiStatus } from '@quality-intelligence/shared/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { errorSummary } from '../common/utils/error-summary.util';
import { LlmService } from './llm.service';
import { Logger } from '@nestjs/common';
import { AnyMember } from '../auth/permissions.guard';

@ApiTags(AI_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(AI_CONTROLLER_PATH)
export class AiStatusController {
  private readonly logger = new Logger(AiStatusController.name);

  constructor(private readonly llm: LlmService) {}

  @AnyMember()
  @Get('status')
  @ApiOperation({
    summary: 'Whether the LiteLLM gateway is configured and reachable, and which models it serves',
  })
  @ApiResponse({ status: HttpStatus.OK })
  async status(): Promise<AiStatus> {
    const model = this.llm.modelAlias();
    const checkedAt = new Date();
    if (!this.llm.isConfigured()) {
      return { configured: false, gateway: 'not_configured', model, models: [], checkedAt };
    }
    try {
      const models = await this.llm.listModels();
      return { configured: true, gateway: 'reachable', model, models, checkedAt };
    } catch (error) {
      this.logger.warn(`LLM gateway is not reachable (${errorSummary(error)})`);
      return { configured: true, gateway: 'unreachable', model, models: [], checkedAt };
    }
  }
}
