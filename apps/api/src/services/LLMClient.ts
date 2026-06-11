import { logger } from '../utils/logger'
import { LLMGenerateInput, LLMGenerateOutput } from '@novel-agent/shared'
import { withRetry } from '../utils/retry'
import { llmConfigStore } from './LLMConfigStore'

function getTimeoutMs(stage: string): number {
  const envTimeout = Number(process.env.OPENAI_TIMEOUT_MS || 0)
  const baseTimeout = envTimeout > 0 ? envTimeout : 120_000
  if (stage && stage.includes('scene_')) {
    return Math.max(baseTimeout, 180_000)
  }
  return baseTimeout
}

function isRetryableError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  const msg = error.message.toLowerCase()
  return (
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('enotfound') ||
    msg.includes('econnrefused') ||
    msg.includes('aborted') ||
    msg.includes('network') ||
    msg.includes('5') ||
    msg.includes('429') ||
    msg.includes('500') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504')
  )
}

function extractChapterNo(prompt: string, fallback = 1) {
  const patterns = [/第\s*(\d+)\s*章/, /chapterNo["']?\s*[:=]\s*["']?(\d+)/i, /"chapterNo"\s*:\s*(\d+)/]
  for (const pattern of patterns) {
    const match = prompt.match(pattern)
    if (match) return parseInt(match[1], 10)
  }
  return fallback
}

function extractOutlineExtendRange(prompt: string) {
  const startMatch = prompt.match(/startChapterNo["']?\s*[:=]\s*["']?(\d+)/i) || prompt.match(/第\s*(\d+)\s*章开始/)
  const countMatch = prompt.match(/count["']?\s*[:=]\s*["']?(\d+)/i) || prompt.match(/连续生成\s*(\d+)\s*章/)
  return {
    startChapterNo: startMatch ? parseInt(startMatch[1], 10) : 1,
    count: countMatch ? parseInt(countMatch[1], 10) : 30,
  }
}

function buildOutlines(count = 30, startChapterNo = 1) {
  return Array.from({ length: count }, (_, index) => {
    const chapterNo = startChapterNo + index
    return {
      volumeNo: Math.ceil(chapterNo / 10),
      chapterNo,
      chapterTitle: `第${chapterNo}章 丹道试炼${chapterNo}`,
      chapterGoal: `推进主角第${chapterNo}章成长，埋入连续剧情线索`,
      mainEvent: `林焱完成第${chapterNo}场试炼并获得新线索`,
      conflict: `林焱与丹宗外门势力在第${chapterNo}章发生冲突`,
      characterChange: `林焱在第${chapterNo}章更加主动`,
      foreshadowing: `第${chapterNo}章留下龙魂线索`,
      hook: `第${chapterNo}章结尾出现新的丹火异动`,
      expectedWordCount: 2500,
    }
  })
}

function mockResponse(stage: string, prompt: string) {
  const chapterNo = extractChapterNo(prompt)
  switch (stage) {
    case 'concept':
      return {
        concepts: [
          {
            title: '龙魂丹帝',
            logline: '被逐少年觉醒上古龙魂，以丹道逆天改命。',
            summary: '废柴少年林焱意外觉醒龙魂，踏上修炼与复仇之路。',
            sellingPoint: '炼丹升级、家族复仇、宗门争锋',
            protagonist: { name: '林焱', identity: '被逐少年', coreTrait: '隐忍果决' },
            coreHook: '龙魂觉醒后可推演丹方',
            goldenFinger: '龙魂推演丹方与异火感知',
            worldHighlight: '武道与丹道并重的玄幻大陆',
            mainConflict: '龙族遗宝复苏引发宗门与王朝争斗',
            rhythm: '前30章完成家族压迫、丹宗入门、异火试炼三段推进',
            recommendedReason: '经典玄幻升级线，适合端到端验证。',
          },
          {
            title: '万界丹尊',
            logline: '现代炼丹师穿越异界，以丹术征服万界。',
            summary: '地球炼丹大师穿越到万界大陆，重建丹道秩序。',
            sellingPoint: '穿越、炼丹、万界征服',
            protagonist: { name: '陈玄', identity: '穿越炼丹师', coreTrait: '冷静谋略' },
            coreHook: '前世丹道知识在异界大放异彩',
            goldenFinger: '完整丹道传承',
            worldHighlight: '万界互通的大陆体系',
            mainConflict: '各界丹道势力争夺跨界丹方',
            rhythm: '前30章完成立足、扬名、跨界冲突。',
            recommendedReason: '穿越体系清晰，适合长线扩展。',
          },
          {
            title: '天命丹师',
            logline: '命格残缺少年以丹入道，打破命运枷锁。',
            summary: '少年苏墨通过炼丹修复命格，反抗天命阁。',
            sellingPoint: '天命对抗、丹道修行',
            protagonist: { name: '苏墨', identity: '命格残缺少年', coreTrait: '坚韧不屈' },
            coreHook: '炼丹可修复命格缺陷',
            goldenFinger: '天命丹炉',
            worldHighlight: '命格决定一切的宿命世界',
            mainConflict: '天命阁垄断命格改写权',
            rhythm: '前30章完成命格压迫、丹道启蒙、第一次逆命。',
            recommendedReason: '命格设定有差异化。',
          },
        ],
      }
    case 'setting':
      return {
        worldview: '玄元大陆以武道立身，以丹道悟道。大陆分为四域，中域龙城为上古禁地。',
        powerSystem: '炼体、凝气、筑基、金丹、元婴、化神、渡劫、大乘。',
        cultivationLevels: [
          { name: '炼体', description: '打熬肉身，开启灵脉' },
          { name: '凝气', description: '灵气入体，凝练真元' },
          { name: '筑基', description: '筑就道基，可御剑飞行' },
        ],
        geography: [{ name: '青云城', description: '主角前期所在区域', storyRole: '新手村' }],
        factions: [{ name: '丹宗', type: '宗门', role: '主角成长平台', conflictWith: '魔道丹盟' }],
        resources: [{ name: '龙血丹', effect: '增强气血并唤醒龙魂', rarity: '稀有' }],
        rules: ['高阶丹药需要灵魂力与异火配合才能炼制。'],
        forbiddenRules: ['低阶修士不能越级吞服高阶丹药。'],
        conflictSource: '龙族遗宝复苏，引发宗门、家族、王朝争夺。',
      }
    case 'character':
      return {
        characters: [
          { name: '林焱', role: 'protagonist', identity: '被逐少年', personality: '隐忍果决', goal: '夺回尊严并查明龙魂秘密', motivation: '守护母亲遗物', secret: '体内龙魂来自远古龙帝', ability: '龙魂推演丹方', weakness: '前期经脉受损', relationship: [{ target: '苏瑶', type: '盟友', description: '早期帮助主角' }], growthArc: '从隐忍求存到主动反击', firstAppearanceChapter: 1 },
          { name: '苏瑶', role: 'supporting', identity: '丹宗外门弟子', personality: '温和聪慧', goal: '成为丹师', motivation: '救治母亲', secret: '身怀特殊体质', ability: '丹道天赋', weakness: '战力不足', relationship: [{ target: '林焱', type: '盟友', description: '早期引路人' }], growthArc: '从柔弱到独当一面', firstAppearanceChapter: 2 },
          { name: '萧寒', role: 'rival', identity: '丹宗天骄', personality: '孤傲好胜', goal: '丹道第一', motivation: '证明自己', secret: '出身魔道丹盟', ability: '变异灵火', weakness: '根基不稳', relationship: [{ target: '林焱', type: '竞争', description: '丹道之争' }], growthArc: '从敌对到惺惺相惜', firstAppearanceChapter: 5 },
        ],
      }
    case 'outline':
      return { outlines: buildOutlines() }
    case 'outline_extend': {
      const range = extractOutlineExtendRange(prompt)
      return { outlines: buildOutlines(range.count, range.startChapterNo) }
    }
    case 'chapter':
    case 'continuation_chapter':
    case 'continuation_chapter_v2':
      return {
        chapterNo,
        title: `第${chapterNo}章 丹道试炼${chapterNo}`,
        content: `第${chapterNo}章正文。林焱沿着上一章留下的龙魂线索继续前进，在丹宗试炼中识破对手布置的陷阱，并以龙魂推演出新的丹方。苏瑶提醒他，异火波动与中域龙城有关。章节结尾，龙魂低声说：“第${chapterNo + 1}章，你会看到真正的敌人。”`,
        wordCount: 2600,
      }
    case 'review':
    case 'review_v25':
      return {
        overallScore: 86,
        checks: {
          characterConsistency: { score: 88, problem: '人物动机基本一致', suggestion: '增加细节动作' },
          worldConsistency: { score: 90, problem: '设定无明显冲突', suggestion: '补充丹火规则' },
          plotLogic: { score: 84, problem: '转折略快', suggestion: '增加铺垫' },
          rhythm: { score: 85, problem: '中段可压缩', suggestion: '强化冲突' },
          conflictStrength: { score: 86, problem: '冲突有效', suggestion: '提高代价' },
          sellingPointScore: { score: 88, problem: '爽点清楚', suggestion: '强化反击' },
          foreshadowing: { score: 84, problem: '伏笔自然', suggestion: '保留未回收线索' },
          endingHook: { score: 88, problem: '钩子明确', suggestion: '提高悬念' },
        },
        problems: ['转折略快', '中段冲突可更强'],
        suggestions: ['增加铺垫', '提高失败代价'],
        rewriteFocus: ['强化反击', '保留伏笔'],
        matchedRules: stage === 'review_v25' ? ['冲突递进', '结尾钩子'] : [],
        v25Notes: stage === 'review_v25' ? '已参考 V2.5 知识经验上下文完成自检。' : undefined,
      }
    case 'polish':
    case 'polish_v25':
      return {
        chapterNo,
        title: `第${chapterNo}章 丹道试炼${chapterNo}`,
        polishedContent: `第${chapterNo}章优化正文。林焱没有立刻反击，而是先观察丹宗试炼场的灵火流向。他借龙魂推演出对手陷阱的破绽，在众人质疑中炼成新丹。苏瑶意识到异火波动并非偶然，中域龙城的旧线索再次浮现。章节结尾，龙魂提醒他：“第${chapterNo + 1}章，真正的敌人会露面。”`,
        improvements: ['补充观察细节', '强化冲突代价', '保留龙城伏笔'],
        usedRules: stage === 'polish_v25' ? ['冲突递进', '卖点前置'] : [],
        usedTemplates: stage === 'polish_v25' ? ['打脸反击模板'] : [],
        wordCount: 2700,
      }
    case 'chapter_summary':
      return {
        summary: `第${chapterNo}章中，林焱完成丹宗试炼并发现龙城线索继续发酵。`,
        keyEvents: [`第${chapterNo}章试炼完成`, `龙城线索推进`],
        characterChanges: [{ characterName: '林焱', change: `第${chapterNo}章后更加主动` }],
        newClues: [`第${chapterNo}章异火波动`],
        newForeshadowing: [`第${chapterNo}章龙城伏笔`],
        resolvedForeshadowing: chapterNo > 3 ? [`第${chapterNo - 2}章旧伏笔被部分解释`] : [],
        unresolvedConflicts: ['丹宗外门竞争仍在'],
        nextChapterHint: `第${chapterNo + 1}章继续推进丹宗冲突。`,
      }
    case 'story_event':
      return {
        events: [
          {
            eventType: chapterNo % 5 === 0 ? 'CONFLICT_ESCALATE' : 'PLOT_ADVANCE',
            title: `第${chapterNo}章关键事件`,
            description: `林焱在第${chapterNo}章推进丹宗主线。`,
            involvedCharacters: ['林焱', '苏瑶'],
            location: '丹宗外门',
            cause: '丹宗试炼开启',
            consequence: `第${chapterNo + 1}章冲突升级`,
            importance: chapterNo % 5 === 0 ? 5 : 4,
          },
        ],
      }
    case 'character_state':
      return {
        states: [
          {
            characterName: '林焱',
            location: '丹宗外门',
            physicalStatus: '状态稳定',
            powerLevel: `炼体${chapterNo}重`,
            currentGoal: `准备第${chapterNo + 1}章试炼`,
            emotionalState: '坚定',
            relationshipState: { '苏瑶': '信任加深' },
            knownSecrets: ['龙魂存在'],
            injuriesOrLimits: [],
            recentActions: [`完成第${chapterNo}章试炼`],
          },
        ],
      }
    case 'foreshadowing':
      return {
        newItems: [
          {
            content: `第${chapterNo}章龙城伏笔`,
            purpose: '后续揭示龙魂来源',
            relatedCharacters: ['林焱'],
            expectedResolveChapterNo: chapterNo + 5,
            importance: chapterNo % 5 === 0 ? 5 : 3,
          },
        ],
        resolvedItems: chapterNo > 6 ? [{ content: `第${chapterNo - 5}章龙城伏笔` }] : [],
      }
    case 'snapshot':
      return {
        title: `第${chapterNo}章自动快照`,
        summary: `截至第${chapterNo}章，丹宗试炼线和龙城伏笔仍是主线。`,
        stateData: {
          story: { phase: `第${chapterNo}章丹宗阶段` },
          characters: [{ name: '林焱', location: '丹宗外门' }],
          conflicts: [{ title: '丹宗外门竞争', status: 'active' }],
          foreshadowing: [{ content: `第${chapterNo}章龙城伏笔` }],
          worldState: {},
          relationshipState: {},
        },
      }
    case 'experience_evaluate':
      return {
        overallScore: 86,
        coolPointScore: 88,
        conflictScore: 84,
        rhythmScore: 85,
        hookScore: 89,
        characterScore: 83,
        commercialScore: 87,
        problems: ['冲突代价还可以更具体', '章末危险感可以继续提高'],
        suggestions: ['增加围观者反应形成爽点扩散', '让反派在结尾抛出更高层级威胁'],
        matchedRules: ['爽点前置压迫', '冲突递进', '结尾钩子'],
        usedTemplates: ['打脸反击模板', '危机救场模板'],
      }
    case 'creative_analysis':
      return {
        summary: '项目主线推进稳定，爽点和张力数据已经形成可追踪闭环。',
        strengths: ['核心金手指清晰', '章节结尾有持续钩子', '人物状态与事件日志可支撑长篇续写'],
        risks: ['中段容易重复试炼结构', '反派层级需要逐步抬升'],
        nextChapterSuggestions: ['下一章提高危机等级', '安排一次公开反击', '补充主角短期目标的代价'],
        tensionAdvice: '保持上升趋势，但每3章安排一次短暂回落用于铺垫更大爆点。',
      }
    case 'scene_plan':
      return {
        scenes: [
          { sceneNo: 1, sceneTitle: `第${chapterNo}章-引入危机`, sceneType: 'SETUP', sceneGoal: '交代本章目标并引出外部压力', location: '丹宗外门', characters: ['林焱', '苏瑶'], conflict: '试炼规则突然改变', tensionTarget: 62, coolPointTarget: 55, hookRequirement: '结尾出现强敌名字', requiredEvents: ['试炼开始'], requiredStateChanges: ['林焱目标明确'], relatedTemplates: ['危机救场模板'], relatedForeshadowing: ['龙城线索'] },
          { sceneNo: 2, sceneTitle: `第${chapterNo}章-正面冲突`, sceneType: 'CONFLICT', sceneGoal: '让主角与对手发生可感知对抗', location: '试炼场', characters: ['林焱', '萧寒'], conflict: '对手布下丹火陷阱', tensionTarget: 78, coolPointTarget: 72, hookRequirement: '主角发现破局机会', requiredEvents: ['丹火陷阱爆发'], requiredStateChanges: ['冲突升级'], relatedTemplates: ['打脸反击模板'], relatedForeshadowing: ['异火波动'] },
          { sceneNo: 3, sceneTitle: `第${chapterNo}章-爽点反击`, sceneType: 'COOL_POINT', sceneGoal: '完成本章主要爽点并留下下一章钩子', location: '试炼场中心', characters: ['林焱', '苏瑶', '萧寒'], conflict: '主角公开反击', tensionTarget: 86, coolPointTarget: 90, hookRequirement: '龙魂提示真正敌人即将露面', requiredEvents: ['炼成新丹', '反击成功'], requiredStateChanges: ['主角声望提升'], relatedTemplates: ['升级突破模板'], relatedForeshadowing: ['真正敌人'] },
        ],
      }
    case 'scene_write': {
      const content = `场景正文。林焱踏入丹宗试炼场，灵火沿着石纹游走，逼得围观弟子纷纷后退。他没有急着出手，而是借龙魂推演阵纹破绽，在众人质疑中稳住丹炉。对手的冷笑刚刚响起，炉中丹香已经反压全场，新的危机也在场外悄然逼近。`
      return {
        content,
        usedTemplates: ['打脸反击模板'],
        usedRules: ['冲突递进', '结尾钩子'],
        wordCount: content.replace(/\s+/g, '').length,
      }
    }
    case 'scene_validate': {
      const isPostRepair = prompt.includes('beforeContent')
      return {
        overallScore: isPostRepair ? 82 : 68,
        goalAchieved: isPostRepair ? true : false,
        consistencyScore: isPostRepair ? 84 : 70,
        characterScore: isPostRepair ? 82 : 72,
        conflictScore: isPostRepair ? 83 : 65,
        rhythmScore: 80,
        tensionScore: isPostRepair ? 82 : 66,
        hookScore: isPostRepair ? 81 : 60,
        problems: isPostRepair ? [] : ['冲突不够具体', '结尾钩子缺失'],
        suggestions: isPostRepair ? ['可以继续强化围观反应'] : ['增加对手具体行动', '结尾补充悬念'],
        needsRepair: !isPostRepair,
        repairInstructions: isPostRepair ? '' : '强化冲突描写，补充章末钩子',
      }
    }
    case 'scene_repair':
      return {
        afterContent: `修复后场景正文。林焱踏入丹宗试炼场，先观察灵火流向，再借龙魂推演阵纹破绽。对手引爆丹火陷阱时，他没有退，反而以更稳的控火手法炼成新丹，让全场质疑变成惊呼。场外，一道真正危险的视线锁定了他。`,
        repairResult: { fixedProblems: ['强化目标达成', '补足结尾钩子'], notes: '保留原场景事件，仅增强冲突与钩子。' },
      }
    case 'scene_state_patch':
      return {
        characterChanges: [{ name: '林焱', change: '试炼中声望提升，确认丹火陷阱与龙城线索有关' }],
        locationChanges: [{ location: '丹宗试炼场', change: '丹火陷阱暴露' }],
        conflictChanges: [{ title: '丹宗外门竞争', change: '冲突升级' }],
        foreshadowingChanges: [{ content: '真正敌人即将露面', status: 'OPEN' }],
        itemChanges: [],
        powerChanges: [{ name: '林焱', change: '控火能力提升' }],
        relationshipChanges: [{ from: '苏瑶', to: '林焱', change: '信任加深' }],
        eventCandidates: [{ title: '试炼反击成功', importance: 4 }],
      }
    case 'scene_compose': {
      const composedContent = `第${chapterNo}章 丹道试炼${chapterNo}\n\n林焱踏入丹宗试炼场时，灵火已经沿着石纹游走。苏瑶低声提醒他，今日的试炼规则被人临时改过。林焱没有急着出手，而是借龙魂推演阵纹破绽。\n\n对手萧寒冷笑着引爆丹火陷阱，围观弟子一片哗然。林焱稳住丹炉，以更细的控火手法反压火势，丹香很快盖过了陷阱中的焦灼气。\n\n当新丹成形，萧寒的脸色终于变了。林焱收丹而立，龙魂却在识海中低声提醒：真正的敌人，还没有入场。`
      return {
        title: `第${chapterNo}章 丹道试炼${chapterNo}`,
        composedContent,
        transitionNotes: ['补充场景间过渡', '统一丹宗试炼语气'],
        polishNotes: ['保留冲突递进', '强化章末钩子'],
        wordCount: composedContent.replace(/\s+/g, '').length,
      }
    }
    default:
      return { message: 'Mock response for ' + stage, chapterNo }
  }
}

class LLMClient {
  async generate(input: LLMGenerateInput): Promise<LLMGenerateOutput> {
    const startTime = Date.now()
    const config = await llmConfigStore.getActiveConfig()
    if (config.provider === 'mock') return this.mockGenerate(input, startTime)
    return withRetry(async () => {
      if (config.provider === 'openai') return this.openaiGenerate(input, startTime)
      throw new Error('Unknown LLM provider: ' + config.provider)
    }, 1, 1000)
  }

  private async mockGenerate(input: LLMGenerateInput, startTime: number): Promise<LLMGenerateOutput> {
    await new Promise(resolve => setTimeout(resolve, Number(process.env.MOCK_LLM_DELAY_MS || 10)))
    return {
      rawText: JSON.stringify(mockResponse(input.stage, input.prompt)),
      modelName: 'mock-model',
      provider: 'mock',
      durationMs: Date.now() - startTime,
    }
  }

  private async openaiGenerate(input: LLMGenerateInput, startTime: number): Promise<LLMGenerateOutput> {
    const config = await llmConfigStore.getActiveConfig()
    const apiKey = config.apiKey
    const baseUrl = config.baseUrl
    const model = input.model || config.model
    if (!apiKey) throw new Error('OPENAI_API_KEY is not set')

    const controller = new AbortController()
    const timeoutMs = getTimeoutMs(input.stage)
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetch(baseUrl + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
        body: JSON.stringify({ model, messages: [{ role: 'user', content: input.prompt }], temperature: input.temperature ?? 0.7, max_tokens: 16384 }),
        signal: controller.signal,
      })
      if (!response.ok) throw new Error('OpenAI API error: ' + response.status + ' ' + await response.text())
      const data = await response.json()
      return { rawText: data.choices?.[0]?.message?.content || '', modelName: model, provider: 'openai', durationMs: Date.now() - startTime }
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('LLM request timed out after ' + timeoutMs + 'ms')
      }
      throw error
    } finally {
      clearTimeout(timeoutId)
    }
  }
}

export const llmClient = new LLMClient()
