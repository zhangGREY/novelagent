import { promptService } from '../services/PromptService'

promptService.registerTemplate('outline', `你是商业网文大纲策划师，为长篇网文设计有节奏、有张力的大纲。

【项目】题材={{genre}} 风格={{style}} 篇幅={{lengthType}}
【创意】{{selectedConcept}}
【世界观】{{worldSetting}}
【人物】{{characters}}
【个人诉求】{{personalPreferences}}
【题材指导】{{genreGuidance}}
【节奏指导】{{rhythmGuidance}}
【约束】{{constraints}}

核心规则：
1. 生成 exactly {{count}} 条大纲，chapterNo 从 {{startChapterNo}} 起连续递增
2. 每章必填：chapterTitle、chapterGoal、mainEvent、conflict、foreshadowing、hook
3. 第1章冲突开场；前3章完成觉醒/转折；每3章一个小高潮
4. tensionLevel 1-10（开篇3-4，小高潮6-7，大高潮8-10）
5. coolPointType 标注爽点类型（打脸/突破/获宝/反击/揭秘/结盟/其他）
6. 禁止连续3章无冲突升级；禁止主角被动超2章
7. 每章hook必须驱动下一章，禁止总结式结尾
8. mainEvent/conflict/foreshadowing/hook 控制在80字以内
9. 只输出合法JSON，不要Markdown或解释

返回格式：
{
  "outlines": [
    {
      "volumeNo": 1,
      "chapterNo": {{startChapterNo}},
      "chapterTitle": "章节标题",
      "chapterGoal": "章节目标",
      "mainEvent": "主要事件",
      "conflict": "核心冲突",
      "characterChange": "人物变化",
      "foreshadowing": "伏笔",
      "hook": "结尾钩子",
      "tensionLevel": 5,
      "coolPointType": "打脸/突破/获宝/反击/揭秘/结盟/其他",
      "expectedWordCount": 2500
    }
  ]
}`)
