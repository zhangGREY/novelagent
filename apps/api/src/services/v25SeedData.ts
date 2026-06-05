export const defaultGenreRules = [
  { genre: '玄幻', ruleType: 'OPENING', title: '玄幻开篇压迫', content: '前三章必须给主角明确压迫、资源差距和反击机会。', priority: 5 },
  { genre: '玄幻', ruleType: 'POWER_SYSTEM', title: '力量体系可升级', content: '每章的能力提升要有代价、资源和阶段边界。', priority: 4 },
  { genre: '仙侠', ruleType: 'RHYTHM', title: '仙侠节奏', content: '修行、因果、宗门冲突要交替推进，避免只堆设定。', priority: 4 },
  { genre: '都市', ruleType: 'COOL_POINT', title: '都市爽点', content: '爽点应落在身份反差、资源调度、现场打脸和关系翻转上。', priority: 4 },
  { genre: '悬疑', ruleType: 'HOOK', title: '悬疑钩子', content: '每章结尾必须留下新问题或推翻一个旧判断。', priority: 5 },
  { genre: '末世', ruleType: 'CONFLICT', title: '末世冲突', content: '外部生存压力和内部人性冲突需要同时存在。', priority: 4 },
  { genre: '通用', ruleType: 'OPENING', title: '黄金三章', content: '第一章立危机，第二章显能力，第三章给第一次可感知胜利。', priority: 5 },
  { genre: '通用', ruleType: 'HOOK', title: '章节钩子', content: '章节末尾要用危险、秘密、奖励或选择制造继续阅读动机。', priority: 5 },
  { genre: '通用', ruleType: 'COOL_POINT', title: '爽点释放', content: '爽点前必须有误判或压迫，爽点后要扩散影响。', priority: 5 },
]

export const defaultWritingTemplates = [
  {
    name: '打脸反击模板',
    templateType: 'COOL_POINT',
    genre: '通用',
    description: '用于误判、压迫后的公开反击桥段。',
    structure: {
      steps: ['建立压迫', '制造误判', '埋下信息差', '冲突爆发', '主角反击', '结果扩散'],
      requiredElements: ['压迫', '误判', '信息差', '反击', '震惊'],
      outputFocus: ['冲突升级', '爽点释放', '后续钩子'],
    },
    triggerTags: ['打脸', '反击', '压迫'],
    priority: 5,
  },
  {
    name: '升级突破模板',
    templateType: 'POWER_UP',
    genre: '玄幻',
    description: '用于能力突破、资源消耗和境界变化。',
    structure: {
      steps: ['明确瓶颈', '获得资源', '付出代价', '突破异象', '战力验证'],
      requiredElements: ['瓶颈', '代价', '突破', '验证'],
      outputFocus: ['成长感', '体系可信度'],
    },
    triggerTags: ['升级', '突破', '修炼'],
    priority: 4,
  },
  {
    name: '拍卖会模板',
    templateType: 'SCENE',
    genre: '通用',
    description: '用于资源争夺、身份反差和势力亮相。',
    structure: {
      steps: ['展示稀缺资源', '多方竞价', '主角识货', '反派抬价', '主角破局', '埋下追杀'],
      requiredElements: ['资源', '竞价', '识货', '破局'],
      outputFocus: ['资源爽点', '势力关系'],
    },
    triggerTags: ['拍卖', '资源', '竞价'],
    priority: 3,
  },
  {
    name: '宗门大比模板',
    templateType: 'SCENE',
    genre: '玄幻',
    description: '用于公开竞技和阶层打破。',
    structure: {
      steps: ['排名压力', '规则说明', '强敌压场', '主角出手', '意外变局', '更高层关注'],
      requiredElements: ['规则', '强敌', '出手', '关注'],
      outputFocus: ['竞技爽感', '后续资源'],
    },
    triggerTags: ['大比', '竞技', '排名'],
    priority: 4,
  },
  {
    name: '秘境探索模板',
    templateType: 'SCENE',
    genre: '玄幻',
    description: '用于探索、伏笔、资源与危机并行。',
    structure: {
      steps: ['进入未知区域', '发现异常', '队伍分歧', '危机爆发', '主角识破规则', '获得线索'],
      requiredElements: ['未知', '危机', '规则', '线索'],
      outputFocus: ['探索感', '伏笔推进'],
    },
    triggerTags: ['秘境', '探索', '遗迹'],
    priority: 4,
  },
  {
    name: '危机救场模板',
    templateType: 'CONFLICT',
    genre: '通用',
    description: '用于主角在绝境中登场解决问题。',
    structure: {
      steps: ['局势崩坏', '众人无解', '主角判断关键', '承担风险', '逆转局面', '新的代价出现'],
      requiredElements: ['绝境', '判断', '风险', '逆转'],
      outputFocus: ['英雄感', '代价感'],
    },
    triggerTags: ['救场', '危机', '逆转'],
    priority: 4,
  },
]

export const defaultExperienceRules = [
  { ruleName: '开篇吸引力', ruleCategory: 'OPENING_ATTRACTION', applyStage: 'BEFORE_GENERATION', genre: '通用', content: '章节开头 300 字内需要出现冲突、异常或明确目标。', weight: 5 },
  { ruleName: '爽点前置压迫', ruleCategory: 'COOL_POINT', applyStage: 'BEFORE_GENERATION', genre: '通用', content: '爽点之前必须让读者感到主角承压或被误判。', weight: 5 },
  { ruleName: '冲突递进', ruleCategory: 'CONFLICT', applyStage: 'AFTER_GENERATION', genre: '通用', content: '章节冲突应至少有一次升级，不能只停留在口头争执。', weight: 4 },
  { ruleName: '节奏张弛', ruleCategory: 'RHYTHM', applyStage: 'AFTER_GENERATION', genre: '通用', content: '说明、行动、对话要交替出现，避免连续大段设定。', weight: 4 },
  { ruleName: '人物主动性', ruleCategory: 'CHARACTER', applyStage: 'AFTER_GENERATION', genre: '通用', content: '主角需要做出主动选择，而不是只被事件推着走。', weight: 4 },
  { ruleName: '结尾钩子', ruleCategory: 'HOOK', applyStage: 'AFTER_GENERATION', genre: '通用', content: '结尾需要留下未完成冲突、新奖励或新危险。', weight: 5 },
  { ruleName: '商业化读感', ruleCategory: 'COMMERCIAL', applyStage: 'POLISH', genre: '通用', content: '润色时优先增强可读性、情绪释放和下一章期待。', weight: 4 },
]

export const defaultStyleCorpus = [
  { styleName: '热血爽文', genre: '通用', contentType: 'BATTLE', sampleText: '他没有后退，反而迎着所有人的质疑向前一步。下一息，沉寂的力量轰然爆发。', styleNotes: '短句推动，强调反击和现场震惊。', tags: ['战斗', '爽点'] },
  { styleName: '热血爽文', genre: '通用', contentType: 'DIALOGUE', sampleText: '“你说我不配？”他抬眼，声音不高，却让满场安静下来，“那就睁大眼看清楚。”', styleNotes: '对白要有压迫后的反击感。', tags: ['对白', '打脸'] },
]

export const defaultKnowledgeEntries = [
  { scope: 'system', category: 'writing', title: '网文章节目标', content: '每章至少完成一个读者可感知的推进：信息、关系、战力、资源或危机。', tags: ['章节', '推进'], priority: 5 },
  { scope: 'system', category: 'commercial', title: '付费章节读感', content: '付费章节要避免纯铺垫，必须提供即时满足或强烈期待。', tags: ['商业化', '爽点'], priority: 4 },
]
