"use client"

import Link from "next/link"

function Card(props: { title: string; desc?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-950/70 p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-100">{props.title}</h2>
          {props.desc && <p className="mt-1 text-sm leading-6 text-slate-400">{props.desc}</p>}
        </div>
        {props.action}
      </div>
      {props.children}
    </section>
  )
}

export function KnowledgePanel({ projectId }: { projectId: string }) {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Card title="建议补充的知识" desc="这些不是强制项，但对500章长篇很有帮助。">
        <div className="space-y-3 text-sm text-slate-300">
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3">世界设定：地图、势力、资源、力量体系限制。</div>
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3">人物设定：禁忌行为、秘密、长期目标、关系变化。</div>
          <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3">阶段目标：每30章/50章的主线推进要求。</div>
        </div>
      </Card>
      <Card title="可直接处理">
        <div className="grid gap-2">
          <Link href="/knowledge" className="rounded-md bg-indigo-500 px-4 py-2 text-center text-sm text-white hover:bg-indigo-400">打开知识库</Link>
          <Link href={`/projects/${projectId}/outline`} className="rounded-md border border-slate-700 px-4 py-2 text-center text-sm text-slate-100 hover:bg-slate-900">编辑大纲缺项</Link>
        </div>
      </Card>
      <Card title="使用原则">
        <p className="text-sm leading-6 text-slate-400">知识库不是越多越好。优先补会影响后续连续性的内容：主线规则、人物不能做什么、伏笔回收计划、阶段目标、风格样本。</p>
      </Card>
    </div>
  )
}
