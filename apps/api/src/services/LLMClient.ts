import { logger } from '../utils/logger'
import { LLMGenerateInput, LLMGenerateOutput } from '@novel-agent/shared'
import { withRetry } from '../utils/retry'
import { llmConfigStore } from './LLMConfigStore'

function getTimeoutMs(stage: string): number {
  const envTimeout = Number(process.env.OPENAI_TIMEOUT_MS || 0)
  const baseTimeout = envTimeout > 0 ? envTimeout : 180_000
  if (stage && stage.includes('scene_')) {
    return Math.max(baseTimeout, 300_000)
  }
  if (stage && (stage === 'outline' || stage === 'outline_extend')) {
    return Math.max(baseTimeout, 600_000)
  }
  // Polish and review need longer timeouts for long chapters
  if (stage && (stage === 'polish' || stage === 'polish_v25' || stage === 'review' || stage === 'review_v25')) {
    return Math.max(baseTimeout, 360_000)
  }
  // Chapter generation can also be slow for long chapters
  if (stage && stage === 'chapter') {
    return Math.max(baseTimeout, 300_000)
  }
  // Quality pipeline steps: draft/revision produce long content, reviews analyze long chapters
  if (stage && stage.startsWith('quality_')) {
    return Math.max(baseTimeout, 360_000)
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
  const structuredPatterns = [
    /"chapterNo"\s*:\s*(\d+)/,
    /chapterNo["']?\s*[:=]\s*["']?(\d+)/i,
  ]
  for (const pattern of structuredPatterns) {
    const globalPattern = new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`)
    const matches = [...prompt.matchAll(globalPattern)]
    const match = matches.at(-1)
    if (match) return parseInt(match[1], 10)
  }
  const chapterMatches = [...prompt.matchAll(/第\s*(\d+)\s*章/g)]
  const lastChapterMatch = chapterMatches.at(-1)
  if (lastChapterMatch) return parseInt(lastChapterMatch[1], 10)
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
  const coolPointTypes = ['打脸', '突破', '获宝', '反击', '揭秘', '结盟']
  return Array.from({ length: count }, (_, index) => {
    const chapterNo = startChapterNo + index
    const tensionLevel = Math.min(10, Math.max(3, 4 + Math.floor(index / 3) + (index % 5 === 0 ? 2 : 0) - (index % 7 === 0 ? 1 : 0)))
    const coolPointType = coolPointTypes[index % coolPointTypes.length]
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
      tensionLevel,
      coolPointType,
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
            logline: '被逐少年觉醒龙魂，以丹道逆天改命。',
            summary: '废柴少年林焱被家族驱逐后意外觉醒上古龙魂，龙魂可推演丹方、感知异火。他踏上修炼与复仇之路，从边缘小城到宗门争锋，以丹道崛起对抗龙族遗宝复苏引发的大陆浩劫。',
            sellingPoint: '炼丹升级+龙魂推演，每次突破都有新丹方解锁的爽感',
            protagonist: { name: '林焱', identity: '被逐少年/龙魂觉醒者', coreTrait: '隐忍果决' },
            coreHook: '龙魂觉醒后可推演丹方',
            goldenFinger: '龙魂推演丹方与异火感知，规则：每次推演消耗魂力，魂力不足时推演失败甚至反噬',
            worldHighlight: '武道与丹道并重的玄幻大陆，龙族遗迹遍布四域',
            mainConflict: '外部：龙族遗宝复苏引发宗门与王朝争斗；内心：龙魂力量与人性之间的拉扯',
            rhythm: '第1-3章家族压迫+龙魂觉醒，第5-8章丹宗入门+首次炼丹突破，第10-15章异火试炼+宗门冲突小高潮，第20-25章龙族遗迹+大卷高潮',
            recommendedReason: '经典玄幻升级线，适合端到端验证。',
            targetAudience: '18-30岁男性，喜欢升级流和炼丹题材的玄幻读者',
            differentiation: '龙魂推演丹方机制，炼丹与战斗双线并行',
            riskFlags: [],
          },
          {
            title: '万界丹尊',
            logline: '现代炼丹师穿越异界，以丹术征服万界。',
            summary: '地球炼丹大师陈玄穿越到万界大陆，凭借前世丹道知识重建丹道秩序。他从一个落魄散修起步，在各界丹道势力的围堵中逆势崛起，最终建立跨界丹道体系。',
            sellingPoint: '穿越知识碾压+跨界征服，信息差带来的降维打击爽感',
            protagonist: { name: '陈玄', identity: '穿越炼丹师/落魄散修', coreTrait: '冷静谋略' },
            coreHook: '前世丹道知识在异界大放异彩',
            goldenFinger: '完整丹道传承，限制：前世记忆随修为提升逐步解锁，非一次性获得',
            worldHighlight: '万界互通的大陆体系，各界丹道水平参差不齐',
            mainConflict: '外部：各界丹道势力争夺跨界丹方；内心：前世身份与今生因果的纠葛',
            rhythm: '第1-3章穿越+立足，第5-8章首次扬名+丹会比拼，第10-15章跨界冲突+小高潮，第25-30章万界丹会大高潮',
            recommendedReason: '穿越体系清晰，适合长线扩展。',
            targetAudience: '20-35岁男性，喜欢穿越和知识碾压类网文读者',
            differentiation: '前世记忆逐步解锁机制，跨界丹道经济体系',
            riskFlags: [],
          },
          {
            title: '天命丹师',
            logline: '命格残缺少年以丹入道，打破命运枷锁。',
            summary: '少年苏墨命格残缺被判定为废人，偶然获得天命丹炉后以炼丹修复命格。他反抗天命阁对命格的垄断，在命运与自由的对抗中走出独特道路。',
            sellingPoint: '天命对抗+命格修复，每次修复命格都是一次逆天改命的爽感',
            protagonist: { name: '苏墨', identity: '命格残缺少年/逆命丹师', coreTrait: '坚韧不屈' },
            coreHook: '炼丹可修复命格缺陷',
            goldenFinger: '天命丹炉，规则：只能炼制与命格相关的丹药，代价：每次使用消耗寿命',
            worldHighlight: '命格决定一切的宿命世界，天命阁掌控命格解读权',
            mainConflict: '外部：天命阁垄断命格改写权；内心：修复命格的代价与生存的矛盾',
            rhythm: '第1-3章命格压迫+获得丹炉，第5-8章首次修复命格+小突破，第12-15章对抗天命阁+中段高潮，第25-30章揭露命格真相+大高潮',
            recommendedReason: '命格设定有差异化，逆命主题有情感深度。',
            targetAudience: '18-30岁男女性皆可，喜欢命运抗争和成长蜕变题材读者',
            differentiation: '命格修复机制与寿命代价，宿命vs自由的主题深度',
            riskFlags: [],
          },
        ],
      }
    case 'setting':
      return {
        worldview: '玄元大陆以武道立身，以丹道悟道。大陆分为四域，中域龙城为上古禁地，龙族遗宝引发势力争夺。',
        powerSystem: '炼体→凝气→筑基→金丹→元婴→化神→渡劫→大乘。突破需要丹药辅助+灵脉觉醒+心境突破，越级突破有走火入魔风险。',
        cultivationLevels: [
          { name: '炼体', description: '打熬肉身，开启灵脉', breakthroughCondition: '灵脉觉醒+筑基丹', bottleneck: '经脉受损需修复' },
          { name: '凝气', description: '灵气入体，凝练真元', breakthroughCondition: '真元圆满+悟道', bottleneck: '真元杂质难除' },
          { name: '筑基', description: '筑就道基，可御剑飞行', breakthroughCondition: '道基稳固+金丹契机', bottleneck: '道基不牢则终生止步' },
        ],
        geography: [
          { name: '青云城', description: '主角前期所在区域', storyRole: '新手村', protagonistInteraction: '前期活动区域' },
          { name: '中域龙城', description: '上古龙族禁地', storyRole: '中期决战地', protagonistInteraction: '中期拓展区域' },
          { name: '魔域深渊', description: '魔道势力盘踞之地', storyRole: '后期终极冲突', protagonistInteraction: '后期决战区域' },
        ],
        factions: [
          { name: '丹宗', type: '宗门', role: '主角成长平台', interests: '丹道传承与资源控制', conflictWith: '魔道丹盟', relationshipToProtagonist: '亦敌亦友' },
          { name: '魔道丹盟', type: '暗势力', role: '核心对手', interests: '禁术丹方与龙族遗宝', conflictWith: '丹宗', relationshipToProtagonist: '直接利益冲突' },
          { name: '龙族后裔', type: '隐世势力', role: '盟友', interests: '守护龙族血脉与遗宝', conflictWith: '魔道丹盟', relationshipToProtagonist: '可转化为盟友' },
        ],
        resources: [
          { name: '龙血丹', effect: '增强气血并唤醒龙魂', rarity: '稀有', controlledBy: '丹宗' },
          { name: '异火', effect: '炼丹核心材料', rarity: '极稀有', controlledBy: '多方争夺' },
          { name: '灵脉矿石', effect: '修炼加速', rarity: '常见', controlledBy: '各城主' },
        ],
        rules: ['高阶丹药需要灵魂力与异火配合才能炼制。', '灵脉矿石归城主管辖，私自开采视为重罪。'],
        forbiddenRules: ['低阶修士不能越级吞服高阶丹药，否则经脉尽毁。', '禁术丹方禁止研习，违者逐出宗门。'],
        conflictSource: '龙族遗宝复苏，引发宗门、家族、王朝争夺。可衍生：丹宗内部权力之争、魔道丹盟禁术渗透、龙族后裔身份暴露。',
        socialStructure: '修士阶层统治，宗门掌控核心资源。凡人依附宗门生存，散修地位低下。宗门长老会是最高权力机构。',
        technologyLevel: '以灵气驱动的丹器文明，无现代科技。传送阵、灵气机关等技术仅高阶势力掌握。',
        economicSystem: '灵石为通用货币，丹药和灵材为核心交易品。宗门垄断高阶丹药流通，散修只能在黑市交易。',
        tabooConsequences: [
          { taboo: '越级吞服高阶丹药', consequence: '经脉尽毁，修为全废', storyImpact: '主角每次突破需付出额外代价' },
          { taboo: '研习禁术丹方', consequence: '被宗门追杀，灵魂受污染', storyImpact: '魔道丹盟以此为饵吸引散修' },
        ],
      }
    case 'character':
      return {
        characters: [
          { name: '林焱', role: 'protagonist', identity: '被逐少年', personality: '隐忍果决，但内心渴望被认可', goal: '夺回尊严并查明龙魂秘密', motivation: '守护母亲遗物，证明自己不是废人', secret: '体内龙魂来自远古龙帝', ability: '龙魂推演丹方（每次推演消耗魂力，魂力不足时反噬）', weakness: '前期经脉受损，魂力恢复慢', innerConflict: '想隐忍求存 vs 龙魂不断催促他主动出击', relationship: [{ target: '苏瑶', type: '守护', description: '早期互相扶持，后期可能因立场分歧产生猜忌' }, { target: '萧寒', type: '竞争', description: '丹道之争，可转为惺惺相惜' }], growthArc: '从隐忍求存→被迫反击→主动承担龙魂使命→信念崩塌→重建自我', arcMilestones: ['龙魂觉醒被迫反击', '丹宗公开反击证明自己', '龙魂使命与人性冲突导致信念崩塌', '重建自我选择自己的道路'], signatureLines: ['我忍了十六年，不差这一刻。', '龙魂要我做的，和我自己想做的，不是同一件事。'], firstAppearanceChapter: 1 },
          { name: '苏瑶', role: 'supporting', identity: '丹宗外门弟子', personality: '温和聪慧，但有自己的底线', goal: '成为丹师救治母亲', motivation: '母亲身患奇症，只有高阶丹药可治', secret: '身怀特殊体质，是丹宗暗棋', ability: '丹道天赋（感知灵材品质，但体质限制修为上限）', weakness: '战力不足，体质秘密一旦暴露会被利用', innerConflict: '想独立成长 vs 体质秘密迫使她依赖丹宗庇护', relationship: [{ target: '林焱', type: '守护', description: '早期引路人，后期因丹宗立场可能对立' }, { target: '萧寒', type: '猜忌', description: '互相提防但表面合作' }], growthArc: '从柔弱依附→独当一面→面对立场抉择', arcMilestones: ['首次独立炼丹成功', '发现丹宗利用体质的秘密', '选择站在林焱一边对抗丹宗'], signatureLines: ['我炼丹不是为了丹宗，是为了我娘。', '你以为我不知道你在利用我？'], firstAppearanceChapter: 2 },
          { name: '萧寒', role: 'rival', identity: '丹宗天骄', personality: '孤傲好胜，但内心渴望认可', goal: '丹道第一', motivation: '证明自己不是靠家族上位', secret: '出身魔道丹盟，被安插为内应', ability: '变异灵火（威力大但根基不稳）', weakness: '根基不稳，灵火反噬风险', innerConflict: '想凭实力证明自己 vs 魔道丹盟的出身迫使执行任务', relationship: [{ target: '林焱', type: '竞争', description: '丹道之争，可转为惺惺相惜' }, { target: '苏瑶', type: '猜忌', description: '互相提防但表面合作' }], growthArc: '从敌对竞争→惺惺相惜→身份暴露后的抉择', arcMilestones: ['丹比中与林焱正面对决', '魔道丹盟任务与个人信念冲突', '选择背叛魔道丹盟站在林焱一边'], signatureLines: ['丹道之上，没有侥幸。', '我从来不想当谁的棋子。'], firstAppearanceChapter: 5 },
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
        content: `第${chapterNo}章正文。林焱沿着上一章留下的龙魂线索继续前进，在丹宗试炼中识破对手布置的陷阱，并以龙魂推演出新的丹方。苏瑶提醒他，异火波动与中域龙城有关。章节结尾，龙魂低声说：”第${chapterNo + 1}章，你会看到真正的敌人。”`,
        conflictSummary: `林焱在第${chapterNo}章试炼中遭遇对手陷阱，需以龙魂推演破局`,
        hookDescription: `龙魂警告真正的敌人即将露面，异火波动指向中域龙城`,
        usedForeshadowing: [`第${chapterNo - 2 > 0 ? chapterNo - 2 : 1}章龙城伏笔`, `异火波动线索`],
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
        passThreshold: true,
        qualityLevel: '良好',
        criticalIssues: [],
        ruleCompliance: stage === 'review_v25' ? [{ rule: '冲突递进', hitLocation: '章节中段冲突升级', impactAssessment: '符合但可更强' }] : undefined,
      }
    case 'polish':
    case 'polish_v25':
      return {
        chapterNo,
        title: `第${chapterNo}章 丹道试炼${chapterNo}`,
        polishedContent: `第${chapterNo}章优化正文。林焱没有立刻反击，而是先观察丹宗试炼场的灵火流向。他借龙魂推演出对手陷阱的破绽，在众人质疑中炼成新丹。苏瑶意识到异火波动并非偶然，中域龙城的旧线索再次浮现。章节结尾，龙魂提醒他：”第${chapterNo + 1}章，真正的敌人会露面。”`,
        improvements: ['补充观察细节', '强化冲突代价', '保留龙城伏笔'],
        usedRules: stage === 'polish_v25' ? ['冲突递进', '卖点前置'] : [],
        usedTemplates: stage === 'polish_v25' ? ['打脸反击模板'] : [],
        fixSummary: [{ dimension: '冲突强度', before: '转折略快缺少铺垫', after: '增加观察细节和对手具体行动' }, { dimension: '结尾钩子', before: '钩子不够紧迫', after: '龙魂警告增加紧迫感' }],
        remainingIssues: [],
        ruleApplicationLog: stage === 'polish_v25' ? [{ rule: '冲突递进', action: '在反击前增加观察铺垫', effect: '冲突升级更自然' }] : undefined,
        wordCount: 2700,
      }
    case 'chapter_summary':
      return {
        summary: `第${chapterNo}章中，林焱完成丹宗试炼并发现龙城线索继续发酵。`,
        keyEvents: [`第${chapterNo}章试炼完成（因对手布陷阱，林焱以龙魂推演破局）`, `龙城线索推进（因异火波动，指向中域龙城）`],
        characterChanges: [{ characterName: '林焱', change: `第${chapterNo}章后更加主动` }],
        newClues: [`第${chapterNo}章异火波动（设定线索）`],
        newForeshadowing: [`第${chapterNo}章龙城伏笔（环境描写暗示，预估${chapterNo + 5}章回收）`],
        resolvedForeshadowing: chapterNo > 3 ? [`第${chapterNo - 2}章旧伏笔被部分解释（部分推进）`] : [],
        unresolvedConflicts: ['丹宗外门竞争仍在（人际级）'],
        nextChapterHint: `第${chapterNo + 1}章继续推进丹宗冲突，龙魂警告真正敌人即将露面。`,
        chapterPhase: chapterNo <= 3 ? '开篇' : chapterNo % 10 === 0 ? '高潮' : chapterNo % 5 === 0 ? '升级' : '铺垫',
        emotionalArc: '压抑→爆发→紧迫',
      }
    case 'story_event':
      return {
        events: [
          {
            eventType: chapterNo % 5 === 0 ? 'CONFLICT' : 'PLOT_ADVANCE',
            title: `第${chapterNo}章关键事件`,
            description: `林焱在第${chapterNo}章推进丹宗主线。`,
            involvedCharacters: ['林焱', '苏瑶'],
            location: '丹宗外门',
            cause: '丹宗试炼开启（对手布下陷阱）',
            consequence: `林焱以龙魂推演破局并炼成新丹（声望提升，引起长老注意）`,
            importance: chapterNo % 5 === 0 ? 5 : 4,
          },
        ],
        causalChain: [
          { cause: '对手布下丹火陷阱', effect: '林焱被迫以龙魂推演', strength: '强' },
          { cause: '林焱炼成新丹', effect: '引起丹宗长老注意', strength: '中' },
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
            changeReason: `第${chapterNo}章中林焱完成试炼，以龙魂推演破局`,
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
        resolvedItems: chapterNo > 6 ? [{ id: '', content: `第${chapterNo - 5}章龙城伏笔`, reason: '部分推进' }] : [],
        advancedItems: chapterNo > 3 ? [{ id: '', content: `第${chapterNo - 3}章异火伏笔`, advancement: `第${chapterNo}章中异火波动指向中域龙城` }] : [],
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
    case 'quality_brief':
      return {
        chapterNo,
        title: `第${chapterNo}章质量写作简报`,
        beats: ['试炼规则突变', '主角识破丹火陷阱', '公开反击并留下龙城钩子'],
        requiredFacts: ['林焱只能使用龙魂推演丹方', '林焱当前位于丹宗外门'],
        forbiddenChanges: ['不得无代价越级突破', '不得新增瞬移能力'],
      }
    case 'quality_draft':
      return {
        chapterNo,
        title: `第${chapterNo}章 丹道试炼`,
        content: `第${chapterNo}章质量初稿。林焱站在丹宗外门试炼场，没有贸然出手。他借龙魂推演丹火流向，识破外门弟子布下的陷阱，在众人质疑中炼成新丹。苏瑶发现异火波动指向龙城，而场外还有真正的敌人在观察。`,
        proposedFacts: [
          { category: 'LOCATION', subject: '林焱', predicate: 'location', value: '丹宗外门', evidence: '林焱站在丹宗外门试炼场' },
        ],
      }
    case 'quality_consistency_review':
      return {
        score: 92,
        issues: [],
        proposedFacts: [
          { category: 'LOCATION', subject: '林焱', predicate: 'location', value: '丹宗外门', evidence: '林焱站在丹宗外门试炼场' },
        ],
      }
    case 'quality_narrative_review':
      return {
        score: 86,
        issues: [
          { severity: 'MEDIUM', code: 'NARRATIVE_STAKES', message: '失败代价还可更具体', evidence: '试炼失败后果未展开', suggestedFix: '补充被逐出外门的直接代价' },
        ],
      }
    case 'quality_style_review':
      return {
        score: 84,
        issues: [
          { severity: 'LOW', code: 'STYLE_REACTION', message: '围观反应略少', evidence: '众人质疑一笔带过', suggestedFix: '增加一处具体反应' },
        ],
      }
    case 'quality_revision':
      return {
        chapterNo,
        title: `第${chapterNo}章 丹道试炼`,
        revisedContent: `第${chapterNo}章优化正文。林焱站在丹宗外门试炼场，若今日失败，他将失去外门资格。他没有贸然出手，而是先观察丹火流向，再借龙魂推演阵纹破绽。对手引爆陷阱时，他稳住丹炉，在一片惊呼中炼成新丹。苏瑶随即发现异火波动指向龙城；场外，那道真正危险的视线仍未移开。`,
        appliedIssueCodes: ['NARRATIVE_STAKES', 'STYLE_REACTION'],
        proposedFacts: [
          { category: 'LOCATION', subject: '林焱', predicate: 'location', value: '丹宗外门', evidence: '林焱站在丹宗外门试炼场' },
        ],
      }
    case 'quality_final_review':
      return {
        overallScore: 88,
        consistencyScore: 92,
        narrativeScore: 86,
        styleScore: 84,
        issues: [],
        proposedFacts: [
          { category: 'LOCATION', subject: '林焱', predicate: 'location', value: '丹宗外门', evidence: '林焱站在丹宗外门试炼场' },
        ],
      }
    case 'quality_memory_extract':
      return {
        summary: {
          summary: `第${chapterNo}章中，林焱识破丹火陷阱并完成公开反击，龙城线索继续推进。`,
          keyEvents: ['林焱识破丹火陷阱', '林焱炼成新丹', '异火波动指向龙城'],
          characterChanges: [{ characterName: '林焱', change: '面对公开压力时更加主动' }],
          newClues: ['异火波动与龙城有关'],
          newForeshadowing: ['场外真正敌人的视线'],
          unresolvedConflicts: ['丹宗外门竞争仍在继续'],
          nextChapterHint: '追查场外观察者与龙城的关系',
        },
        events: [
          {
            eventType: 'PLOT_ADVANCE',
            title: '丹宗试炼公开反击',
            description: '林焱识破丹火陷阱并炼成新丹。',
            involvedCharacters: ['林焱', '苏瑶'],
            location: '丹宗外门',
            cause: '外门弟子布下丹火陷阱',
            consequence: '林焱声望提升并引起隐藏敌人注意',
            importance: 4,
          },
        ],
        characterStates: [
          {
            characterName: '林焱',
            location: '丹宗外门',
            physicalStatus: '状态稳定',
            powerLevel: '炼体',
            currentGoal: '追查龙城线索',
            emotionalState: '坚定',
            relationshipState: { 苏瑶: '信任加深' },
            knownSecrets: ['龙魂存在'],
            injuriesOrLimits: [],
            recentActions: ['识破丹火陷阱', '炼成新丹'],
          },
        ],
        foreshadowing: [
          {
            content: `第${chapterNo}章场外真正敌人的视线`,
            purpose: '引出龙城势力',
            relatedCharacters: ['林焱'],
            expectedResolveChapterNo: chapterNo + 5,
            importance: 4,
          },
        ],
        canonFacts: [
          { category: 'LOCATION', subject: '林焱', predicate: 'location', value: '丹宗外门', evidence: '林焱在丹宗外门完成试炼' },
          { category: 'MOTIVATION', subject: '林焱', predicate: 'currentGoal', value: '追查龙城线索', evidence: '异火波动指向龙城' },
        ],
        qualityMetrics: {
          overallScore: 88,
          coolPointScore: 86,
          conflictScore: 85,
          rhythmScore: 84,
          hookScore: 88,
          characterScore: 84,
          commercialScore: 86,
        },
        tension: {
          conflictLevel: 8,
          coolPointLevel: 8,
          crisisLevel: 7,
          emotionLevel: 7,
          infoDensity: 7,
          hookLevel: 9,
          overallTension: 8,
        },
      }
    default:
      return { message: 'Mock response for ' + stage, chapterNo }
  }
}

class LLMClient {
  async generate(input: LLMGenerateInput): Promise<LLMGenerateOutput> {
    const startTime = Date.now()
    const config = await llmConfigStore.getActiveConfig()
    const provider = input.provider || config.provider
    if (provider === 'mock') return this.mockGenerate(input, startTime)
    return withRetry(async () => {
      if (provider === 'openai') return this.openaiGenerate(input, startTime)
      throw new Error('Unknown LLM provider: ' + provider)
    }, 2, 2000)
  }

  private async mockGenerate(input: LLMGenerateInput, startTime: number): Promise<LLMGenerateOutput> {
    await new Promise(resolve => setTimeout(resolve, Number(process.env.MOCK_LLM_DELAY_MS || 10)))
    return {
      rawText: JSON.stringify(mockResponse(input.stage, input.prompt)),
      modelName: 'mock-model',
      provider: 'mock',
      durationMs: Date.now() - startTime,
      inputTokens: Math.ceil(input.prompt.length / 2),
      outputTokens: Math.ceil(JSON.stringify(mockResponse(input.stage, input.prompt)).length / 2),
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
        body: JSON.stringify({ model, messages: [{ role: 'user', content: input.prompt }], temperature: input.temperature ?? 0.7, max_tokens: input.maxTokens ?? 16384 }),
        signal: controller.signal,
      })
      if (!response.ok) throw new Error('OpenAI API error: ' + response.status + ' ' + await response.text())
      const data = await response.json()
      return {
        rawText: data.choices?.[0]?.message?.content || '',
        modelName: model,
        provider: 'openai',
        durationMs: Date.now() - startTime,
        inputTokens: data.usage?.prompt_tokens,
        outputTokens: data.usage?.completion_tokens,
      }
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
