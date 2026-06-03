import { logger } from '../utils/logger'
import '../prompts/concept'
import '../prompts/setting'
import '../prompts/character'
import '../prompts/outline'
import '../prompts/chapter'
import '../prompts/review'
import '../prompts/polish'

export function registerAllPrompts(): void {
  logger.info('All prompt templates registered')
}