import { promptService } from '../services/PromptService'

promptService.registerTemplate('setting', `你是小说世界观架构师。请基于已选创意方案，自动生成完整世界观设定。

项目：题材={{genre}} 风格={{style}} 篇幅={{lengthType}}

已选创意：
{{selectedConcept}}

用户约束：
{{constraints}}

请输出合法JSON：
{
  "worldview": "世界观概述",
  "powerSystem": "力量体系说明",
  "cultivationLevels": [{"name":"等级名称","description":"说明"}],
  "geography": [{"name":"区域名称","description":"说明","storyRole":"剧情作用"}],
  "factions": [{"name":"势力名称","type":"类型","role":"剧情作用","conflictWith":"冲突对象"}],
  "resources": [{"name":"资源名称","effect":"作用","rarity":"稀有度"}],
  "rules": ["世界运行规则"],
  "forbiddenRules": ["禁忌规则"],
  "conflictSource": "核心冲突来源"
}`)