import { Module } from '@nestjs/common';
import { SkillsModule } from '../skills/skills.module';
import { GeminiService } from './gemini.service';
import { SkillPromptService } from './skill-prompt.service';

@Module({
  imports: [SkillsModule],
  providers: [GeminiService, SkillPromptService],
  exports: [GeminiService, SkillPromptService],
})
export class AiModule {}
