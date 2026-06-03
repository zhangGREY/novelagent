import { logger } from '../utils/logger'

export class PromptService {
  private templates: Record<string, string> = {}

  registerTemplate(stage: string, template: string): void {
    this.templates[stage] = template
    logger.debug(`Registered prompt template for stage: ${stage}`)
  }

  getTemplate(stage: string): string {
    const template = this.templates[stage]
    if (!template) throw new Error(`No prompt template for stage: ${stage}`)
    return template
  }

  render(stage: string, variables: Record<string, unknown>): string {
    const template = this.getTemplate(stage)
    let rendered = template
    for (const [key, value] of Object.entries(variables)) {
      const replacement = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
      rendered = rendered.replaceAll(`{{${key}}}`, replacement)
    }
    return rendered
  }
}

export const promptService = new PromptService()