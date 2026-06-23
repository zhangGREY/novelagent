import { logger } from '../utils/logger'
import '../prompts/concept'
import '../prompts/setting'
import '../prompts/character'
import '../prompts/outline'
import '../prompts/outline_extend'
import '../prompts/chapter'
import '../prompts/review'
import '../prompts/polish'
import '../prompts/continuation_chapter'
import '../prompts/chapter_summary'
import '../prompts/story_event'
import '../prompts/character_state'
import '../prompts/foreshadowing'
import '../prompts/continuation_chapter_v2'
import '../prompts/v25'
import '../prompts/scene'
import '../prompts/quality'

export function registerAllPrompts(): void {
  logger.info('All prompt templates registered')
}
