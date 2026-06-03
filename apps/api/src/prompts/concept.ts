import { promptService } from '../services/PromptService'

promptService.registerTemplate('concept', `你是资深网文主创策划，擅长根据极少输入构思商业化小说方案。

用户输入：
- 题材：{{genre}}
- 风格：{{style}}
- 篇幅：{{lengthType}}
- 灵感：{{userSeedPrompt}}
- 用户约束：{{constraints}}

请生成3个差异明显的小数创意方案。
要求：1.每个方案必须有强卖点。2.每个方案必须适合所选题材和风格。3.每个方案要具备可扩展成长篇小说的潜力。4.不要要求用户继续补充设定。5.不要生成过于平淡的设定。6.输出必须是合法JSON，不要输出Markdown。

JSON格式：
{
  "concepts": [
    {
      "title": "书名",
      "logline": "一句话卖点",
      "summary": "故事简介",
      "sellingPoint": "核心卖点",
      "protagonist": { "name": "主角姓名", "identity": "主角身份", "coreTrait": "核心性格" },
      "coreHook": "核心钩子",
      "goldenFinger": "金手指或核心能力",
      "worldHighlight": "世界观亮点",
      "mainConflict": "主线冲突",
      "rhythm": "前30章节奏设计",
      "recommendedReason": "推荐理由"
    }
  ]
}`)