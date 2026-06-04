import { logger } from '../utils/logger'
import { LLMGenerateInput, LLMGenerateOutput } from '@novel-agent/shared'
import { withRetry } from '../utils/retry'
import { llmConfigStore } from './LLMConfigStore'

const MOCK_RESPONSES: Record<string, string> = {
  concept: JSON.stringify({ concepts: [
    { title: '龙魂丹帝', logline: '被逐少年觉醒上古龙魂，以丹道逆天改命', summary: '废柴少年意外觉醒龙魂，踏上修炼之路', sellingPoint: '炼丹升级+家族复仇+宗门争霸', protagonist: { name: '林焱', identity: '被逐少年', coreTrait: '隐忍果决' }, coreHook: '龙魂觉醒后获得炼丹天赋', goldenFinger: '龙魂推演丹方', worldHighlight: '武道与丹道并重的玄幻大陆', mainConflict: '龙族遗宝复苏引发争斗', rhythm: '前3章高压→5章小高潮→10章爽点', recommendedReason: '经典玄幻升级流' },
    { title: '万界丹尊', logline: '现代炼丹师穿越异界，以丹术征服万界', summary: '地球炼丹大师穿越到万界大陆', sellingPoint: '穿越+炼丹+万界征服', protagonist: { name: '陈玄', identity: '穿越炼丹师', coreTrait: '冷静谋略' }, coreHook: '前世炼丹知识大放异彩', goldenFinger: '完整丹道传承', worldHighlight: '万界互通的大陆体系', mainConflict: '各界丹道势力争夺跨界丹方', rhythm: '前5章立足→8章扬名→15章争霸', recommendedReason: '穿越+万界新颖' },
    { title: '天命丹师', logline: '天命之子以丹入道，打破命运枷锁', summary: '天生命格残缺的少年通过炼丹重塑命运', sellingPoint: '天命对抗+丹道修行', protagonist: { name: '苏墨', identity: '命格残缺少年', coreTrait: '坚韧不屈' }, coreHook: '炼丹可修复命格缺陷', goldenFinger: '天命丹炉', worldHighlight: '命格决定一切的宿命世界', mainConflict: '天命阁垄断命格', rhythm: '前3章命格压迫→6章丹道启蒙→10章逆转天命', recommendedReason: '命格+丹道双体系创新' }
  ]}),
  setting: JSON.stringify({ worldview: '这是一个武道与丹道并重的玄幻大陆，修士以武道淬体、以丹道悟道。大陆分为东西南北四大域，中央为禁地龙域。', powerSystem: '武道境界：炼体→凝气→筑基→金丹→元婴→化神→渡劫→大乘', cultivationLevels: [{name:'炼体',description:'打熬肉身，开启灵脉'},{name:'凝气',description:'灵气入体，凝练真元'},{name:'筑基',description:'筑就道基，可御剑飞行'},{name:'金丹',description:'凝结金丹，寿元五百'},{name:'元婴',description:'元婴出窍，移山填海'}], geography: [{name:'青云域',description:'主角前期所在区域',storyRole:'新手村'},{name:'中央龙域',description:'上古龙族遗迹',storyRole:'终局战场'}], factions: [{name:'林家',type:'家族',role:'前期压迫来源',conflictWith:'主角'},{name:'丹宗',type:'宗门',role:'主角成长平台',conflictWith:'魔道'}], resources: [{name:'龙血丹',effect:'增强气血，唤醒龙魂',rarity:'稀有'}], rules: ['丹师需要灵魂力与异火配合才能炼制高阶丹药'], forbiddenRules: ['低阶武者不能越级吞服高阶丹药，否则经脉崩溃'], conflictSource: '龙族遗宝复苏，引发宗门、家族、王朝争斗' }),
  character: JSON.stringify({ characters: [
    { name: '林焱', role: 'protagonist', identity: '被逐少年', personality: '隐忍果决', goal: '夺回尊严，查明龙魂秘密', motivation: '守护母亲遗物', secret: '体内龙魂来自远古龙帝', ability: '龙魂推演丹方，吞服异火增强', weakness: '前期经脉受损', relationship: [{target:'林峰',type:'宿敌',description:'夺走主角少主之位的人'}], growthArc: '从隐忍求存到主动反击', firstAppearanceChapter: 1 },
    { name: '林峰', role: 'antagonist', identity: '林家少主', personality: '骄横霸道', goal: '巩固林家统治', motivation: '权力欲望', secret: '暗中勾结魔道', ability: '家族秘术', weakness: '心性浮躁', growthArc: '从不可一世到被主角超越', firstAppearanceChapter: 1 },
    { name: '赵管事', role: 'antagonist', identity: '林家管事', personality: '阴险刻薄', goal: '打压主角', motivation: '讨好少主', secret: '私吞主角母亲遗物', ability: '凝气境修为', weakness: '实力有限', relationship: [{target:'林焱',type:'压迫',description:'日常欺压主角'}], growthArc: '从小人得志到被反杀', firstAppearanceChapter: 1 },
    { name: '苏瑶', role: 'supporting', identity: '丹宗外门弟子', personality: '温柔聪慧', goal: '成为丹师', motivation: '救治重病母亲', secret: '身怀特殊体质', ability: '丹道天赋', weakness: '战力不足', relationship: [{target:'林焱',type:'盟友',description:'早期帮助主角'}], growthArc: '从柔弱到独当一面', firstAppearanceChapter: 3 },
    { name: '玄长老', role: 'mentor', identity: '丹宗长老', personality: '古怪博学', goal: '寻找传人', motivation: '传承绝学', secret: '曾与龙族有旧', ability: '化神境修为', weakness: '寿元将尽', growthArc: '从隐世到托付传承', firstAppearanceChapter: 5 },
    { name: '萧寒', role: 'rival', identity: '丹宗天骄', personality: '孤傲争强', goal: '丹道第一', motivation: '证明自己', secret: '出身魔道', ability: '变异灵火', weakness: '根基不稳', relationship: [{target:'林焱',type:'竞争',description:'丹道之争'}], growthArc: '从敌对到惺惺相惜', firstAppearanceChapter: 8 }
  ]}),
  outline: JSON.stringify({ outlines: [
    { volumeNo:1,chapterNo:1,chapterTitle:'废少受辱，龙魂初醒',chapterGoal:'交代主角处境，制造压迫感，完成金手指觉醒',mainEvent:'林焱被林家众欺辱，祭祀中觉醒龙魂',conflict:'家族少主之争，主角被逼交出母遗物',characterChange:'林焱从忍耐转向觉醒',foreshadowing:'龙魂提到主角母亲并非普通人',hook:'龙魂苏醒后说：他们夺走的，只是你真正血脉觉醒前的枷锁',expectedWordCount:2500 },
    { volumeNo:1,chapterNo:2,chapterTitle:'丹方初现，异火潜伏',chapterGoal:'展示金手指能力，引入丹道',mainEvent:'林焱在龙魂指引下推演出第一张丹方',conflict:'材料被赵管事截获',characterChange:'林焱开始掌握主动',foreshadowing:'丹方需要异火才能炼制',hook:'异火的气息在禁地深处若隐若现',expectedWordCount:2500 },
    { volumeNo:1,chapterNo:3,chapterTitle:'禁地探索，异火认主',chapterGoal:'获得异火，完成金手指闭环',mainEvent:'林焱潜入禁地获取异火',conflict:'赵管事尾随企图夺宝',characterChange:'林焱实力初次飞跃',foreshadowing:'禁地深处有更古老的存在',hook:'异火入体后龙魂说出龙域真相',expectedWordCount:2500 }
  ]}),
  chapter: JSON.stringify({ chapterNo:1,title:'废少受辱，龙魂初醒',content:'清晨的林家庄园笼罩在一层薄雾之中。\n\n林焱跪在祠堂冰冷的石阶上，膝盖传来钻心的疼痛，但他一声不吭。三年了，从父亲失踪、母亲病逝那天起，他就习惯了这样的日子。\n\n"废物，还在这里装硬气？"\n\n一个尖刻的声音从头顶传来。赵管事嘴角挂着冷笑，手里拿着一卷泛黄的卷轴——那是母亲留给他的唯一遗物。\n\n"赵管事，那是我的……"\n\n"你的？"赵管事将卷轴举高，嗤笑道，"少主说了，林家不养废物。你母亲的丹方，交给少主保管是它的归宿."\n\n周围的家丁发出哄笑声。\n\n林焱攥紧了拳头，指甲陷入掌心。他知道反抗只会换来更重的惩罚，只能压下怒火，低下头。\n\n当日落时分，林焱拖着伤痕累累的身体回到破败的偏院。他坐在角落，从怀中摸出一枚残破的玉佩——母亲临终前塞给他的。\n\n"孩子……当你觉得走投无路时，握紧它……"\n\n玉佩突然滚烫。\n\n一股磅礴的力量从玉佩中涌出，直冲林焱的灵脉。剧痛之中，他感到有什么古老而强大的东西正在他体内苏醒。\n\n一道苍老而威严的声音在脑海中响起：\n\n"终于……等到了血脉的回应."\n\n林焱的瞳孔猛然收缩——他的眼中，竟浮现出金色的竖瞳。\n\n"你是谁？"他颤声问道。\n\n"我？我是你祖上的荣耀，也是他们最恐惧的存在。"那声音停顿了一下，带着一丝复杂的情绪说道，"他们夺走的，只是你真正血脉觉醒前的枷锁."',wordCount:2500 }),
  review: JSON.stringify({ overallScore:82, checks:{ characterConsistency:{score:85,problem:'主角隐忍性格基本一致，但反击略显突然',suggestion:'增加主角提前观察敌人弱点的细节'}, worldConsistency:{score:90,problem:'修炼等级未冲突',suggestion:'可以补充一处丹道规则'}, plotLogic:{score:78,problem:'反派挑衅动机略显单薄',suggestion:'补充反派担心主角母亲丹方被发现的隐忧'}, rhythm:{score:80,problem:'中段铺陈稍长',suggestion:'压缩环境描写，提前进入冲突'}, conflictStrength:{score:82,problem:'冲突强度适中',suggestion:'可以增加赵管事的威胁程度'}, sellingPointScore:{score:85,problem:'金手指觉醒爽点到位',suggestion:'龙魂苏醒时的视觉效果可以更震撼'}, foreshadowing:{score:88,problem:'伏笔自然',suggestion:'龙魂话语可以更隐晦'}, endingHook:{score:90,problem:'结尾钩子有效',suggestion:'钩子已经很强'} }, problems:['反派动机略显单薄','中段铺陈稍长'], suggestions:['补充反派隐忧','压缩中段描写','增强龙魂苏醒视觉效果'], rewriteFocus:['强化主角反击前的观察','增加反派担忧','压缩中段铺陈','增强结尾钩子'] }),
  polish: JSON.stringify({ chapterNo:1,title:'废少受辱，龙魂初醒',polishedContent:'清晨的林家庄园笼罩在薄雾之中。\n\n林焱跪在祠堂石阶上，膝盖传来钻心的疼痛，但他一声不吭。三年了——从父亲失踪、母亲病逝那天起，他就习惯了这样的日子。\n\n"废物，还在装硬气？"\n\n赵管事尖刻的声音从头顶传来，手里捏着一卷泛黄卷轴——那是母亲留给他的唯一遗物。赵管事并非单纯欺辱取乐；他担心少主之位不稳，怕那卷丹方落入旁人手中，成为变数。\n\n"赵管事，那是我的……"\n\n"你的？"赵管事将卷轴举高，嗤笑道，"少主说了，林家不废物."\n\n周围家丁哄笑。林焱攥紧拳头，指甲陷入掌心。他的目光不动声色地扫过赵管事的站位——右脚微跛，身后三步是门槛。如果现在动手，最多一拳。\n\n但还不是时候。\n\n他压下怒火，低下头。\n\n日落时分，林焱拖着伤体回到偏院。他从怀中摸出残破玉佩——母亲临终前塞给他的。\n\n"孩子……走投无路时，握紧它……"\n\n玉佩突然滚烫。\n\n磅礴力量涌入灵脉，剧痛之中，有什么古老而强大的东西正在体内苏醒。金色光芒从玉佩中炸开，整个偏院被照得如同白昼。\n\n一道苍老而威严的声音在脑海炸响：\n\n"终于……等到了血脉的回应."\n\n林焱瞳孔猛然收缩——眼中浮现金色竖瞳。\n\n"你是谁？"\n\n"我是你祖上的荣耀，也是他们最恐惧的存在。"那声音停顿，带着复杂情绪，"他们夺走的，只是你真正血脉觉醒前的枷锁."',improvements:['增加了赵管事的隐忧动机','压缩了中段环境描写','增强了龙魂苏醒的视觉冲击','补充了主角暗中观察的细节'],wordCount:2700 }),
  continuation_chapter: JSON.stringify({ chapterNo:2, title:'丹方初现，异火潜伏', content:'夜幕降临青云城。林焱独坐在偏院石阶上，回想着龙魂的话语。那自称祖上荣耀的声音——究竟源于何处？他低头看手，指间金色光芒仍在微微闪烁。\n\n"嘿，别发呆了."\n\n一道清冷的声音从身后传来。林焱转身，只见白衣女子站在院墙之上。\n\n"你是谁？"\n\n"我叫苏瑶，丹宗外门弟子。有人让我来找你."\n\n林焱警觉起来，但体内龙魂微微震颤，告诉他此人可以信任。\n\n"去哪里？"\n\n"去一个能让你变强的地方。跟我走，或者继续当废物."\n\n林焱攥紧拳头。他跟上了苏瑶的脚步。命运的车轮开始转动.', wordCount:2800 }),
  chapter_summary: JSON.stringify({ summary:'林焱在偏院遇见丹宗弟子苏瑶。龙魂确认此人可信。苏瑶说有人委托她来带林焱变强。林焱决定跟随苏瑶离开林家。', keyEvents:['苏瑶出现','龙魂确认信任','林焱决定离开'], characterChanges:[{ characterName:'林焱', change:'从被动转向主动' }], newClues:['苏瑶来自丹宗'], newForeshadowing:['神秘委托人身份'], resolvedForeshadowing:[], unresolvedConflicts:['林家威胁仍然存在'], nextChapterHint:'林焱跟随苏瑶前往丹宗' }),
  story_event: JSON.stringify({ events:[{ eventType:'RELATIONSHIP', title:'苏瑶邀约', description:'丹宗弟子苏瑶邀林焱前往丹宗', involvedCharacters:['林焱','苏瑶'], location:'林家偏院', cause:'神秘人物委托苏瑶', consequence:'林焱离开林家', importance:4 }] }),
  character_state: JSON.stringify({ states:[{ characterName:'林焱', location:'林家偏院', physicalStatus:'经脉受损但正在修复', powerLevel:'炼体初期', currentGoal:'跟随苏瑶前往丹宗', emotionalState:'坚定', relationshipState:{ '苏瑶':'初步信任' }, knownSecrets:['龙魂存在'], injuriesOrLimits:['经脉未完全恢复'], recentActions:['决定跟随苏瑶'] }] }),
  continuation_chapter_v2: JSON.stringify({ chapterNo:3, title:'禁地探索，异火认主', content:'晨雾未散，林焱随苏瑶抵达丹宗外山。龙魂在识海中低声提醒，山门禁地深处有一缕异火气息正在苏醒。苏瑶原本只想带他登记入门，却被一场突如其来的外门试炼卷入禁地边缘。林焱借龙魂推演丹方，判断异火并非无主之物，而是在等待能承受龙血的人。', wordCount:2800 }),
  temporal_state_update: JSON.stringify({ globalStorySummary:'林焱从林家受辱中觉醒龙魂，接受苏瑶邀约离开林家，故事进入丹宗与异火线索阶段。', currentVolumeSummary:'第一卷围绕林焱脱离林家压迫、进入丹宗并建立丹道根基展开。', currentArcSummary:'林焱正在从被动求生转向主动寻找力量。', activeConflicts:[{title:'林家压迫与追索',status:'active'},{title:'丹宗试炼资格争夺',status:'emerging'}], activeForeshadowing:[{content:'委托苏瑶的神秘人物身份',status:'open'}], activeCharacters:[{characterName:'林焱',location:'丹宗外山',powerLevel:'炼体初期'},{characterName:'苏瑶',location:'丹宗外山',powerLevel:'外门弟子'}], currentLocations:['丹宗外山'], worldState:{changes:'丹宗与异火禁地被引入主线'}, relationshipState:{'林焱-苏瑶':'初步信任'} }),
  event_log: JSON.stringify({ events:[{ eventType:'PLOT_ADVANCE', title:'林焱离开林家', detail:'林焱接受苏瑶邀约，踏上前往丹宗的道路。', participants:['林焱','苏瑶'], relatedCharacters:['林焱','苏瑶'], relatedLocations:['林家偏院'], cause:'神秘人物委托苏瑶接引林焱', consequence:'主线从家族压迫转向丹宗成长', impactScope:'arc', importance:4 },{ eventType:'RELATION_CHANGE', title:'林焱与苏瑶建立初步信任', detail:'龙魂确认苏瑶可信，林焱决定随她同行。', participants:['林焱','苏瑶'], relatedCharacters:['苏瑶'], cause:'苏瑶透露能让林焱变强的机会', consequence:'苏瑶成为早期引路人', impactScope:'volume', importance:3 }] }),
  snapshot: JSON.stringify({ title:'第5章自动快照', summary:'林焱已离开林家，龙魂和丹宗线索成为当前主线。', stateData:{ story:{phase:'丹宗入门前期'}, characters:[], conflicts:[], foreshadowing:[], worldState:{}, relationshipState:{} } }),
  foreshadowing: JSON.stringify({ newItems:[{ content:'委托苏瑶的神秘人物身份', purpose:'后续揭示林焱身世', relatedCharacters:['苏瑶'], expectedResolveChapterNo:8, importance:4 }], resolvedItems:[] }),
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
    const mockResponse = MOCK_RESPONSES[input.stage] || JSON.stringify({ message: 'Mock response for ' + input.stage })
    await new Promise(resolve => setTimeout(resolve, 200))
    return { rawText: mockResponse, modelName: 'mock-model', provider: 'mock', durationMs: Date.now() - startTime }
  }
  private async openaiGenerate(input: LLMGenerateInput, startTime: number): Promise<LLMGenerateOutput> {
    const config = await llmConfigStore.getActiveConfig()
    const apiKey = config.apiKey
    const baseUrl = config.baseUrl
    const model = input.model || config.model
    if (!apiKey) throw new Error('OPENAI_API_KEY is not set')
    const response = await fetch(baseUrl + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: input.prompt }], temperature: input.temperature ?? 0.7, max_tokens: 16384 }),
    })
    if (!response.ok) throw new Error('OpenAI API error: ' + response.status + ' ' + await response.text())
    const data = await response.json()
    return { rawText: data.choices?.[0]?.message?.content || '', modelName: model, provider: 'openai', durationMs: Date.now() - startTime }
  }
}

export const llmClient = new LLMClient()
