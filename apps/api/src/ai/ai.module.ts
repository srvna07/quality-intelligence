import { Module } from '@nestjs/common';
import { SkillsModule } from '../skills/skills.module';
import { AiStatusController } from './ai-status.controller';
import { LlmService } from './llm.service';
import { SkillPromptService } from './skill-prompt.service';

@Module({
  imports: [SkillsModule],
  controllers: [AiStatusController],
  providers: [LlmService, SkillPromptService],
  exports: [LlmService, SkillPromptService],
})
export class AiModule {}
