"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useProjects } from "@/lib/hooks"
import { cleanText } from "@/lib/display"
import { AppShell } from "@/components/layout/AppShell"
import { StatusBadge } from "@/components/business/StatusBadge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageLoading } from "@/components/business/LoadingOverlay"
import { ErrorAlert } from "@/components/business/ErrorAlert"
import { Plus, Settings, BookOpen, Calendar, Tag, Palette, FileText } from "lucide-react"

export default function ProjectsPage() {
  const router = useRouter()
  const { data: projects, isLoading, error, refetch } = useProjects()

  if (isLoading) {
    return (
      <AppShell>
        <PageLoading />
      </AppShell>
    )
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">我的项目</h1>
            <p className="mt-1 text-sm text-muted-foreground">切换项目，或从最近章节继续创作</p>
          </div>
          <div className="flex gap-2">
            <Link href="/settings" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Settings className="mr-1.5 h-3.5 w-3.5" />
              配置大模型
            </Link>
            <Button size="sm" onClick={() => router.push("/")}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              新建项目
            </Button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <ErrorAlert
            message={error.message || "加载项目失败"}
            onRetry={() => refetch()}
          />
        )}

        {/* Empty state */}
        {(!projects || projects.length === 0) && !error && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                <BookOpen className="h-8 w-8 text-primary" />
              </div>
              <p className="mb-1 text-lg font-medium">还没有项目</p>
              <p className="mb-6 text-sm text-muted-foreground">创建一个项目后，就可以从创意一步步生成小说</p>
              <Button onClick={() => router.push("/")}>
                <Plus className="mr-1.5 h-4 w-4" />
                创建项目
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Project grid */}
        {projects && projects.length > 0 && (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <Card
                key={project.id}
                className="group cursor-pointer transition-all duration-200 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5"
                onClick={() => router.push("/projects/" + project.id)}
              >
                <CardContent className="p-5">
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold leading-tight group-hover:text-primary transition-colors">
                      {cleanText(project.title, "未命名项目")}
                    </h2>
                    <StatusBadge status={project.status} showIcon={false} className="shrink-0" />
                  </div>

                  <div className="mb-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Tag className="h-3 w-3 shrink-0" />
                      <span className="truncate">{cleanText(project.genre) || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Palette className="h-3 w-3 shrink-0" />
                      <span className="truncate">{cleanText(project.style) || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <FileText className="h-3 w-3 shrink-0" />
                      <span className="truncate">{cleanText(project.lengthType) || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Calendar className="h-3 w-3 shrink-0" />
                      <span>{new Date(project.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <Button
                    variant={project.status === "READY_FOR_NEXT_CHAPTER" ? "default" : "secondary"}
                    size="sm"
                    className="w-full"
                    onClick={(e) => {
                      e.stopPropagation()
                      router.push("/projects/" + project.id)
                    }}
                  >
                    {project.status === "READY_FOR_NEXT_CHAPTER" ? "继续创作下一章" : "继续创作"}
                  </Button>

                  {!!project.lastAcceptedChapterNo && project.lastAcceptedChapterNo > 0 && (
                    <p className="mt-2 text-center text-xs text-muted-foreground">
                      已写至第 {project.lastAcceptedChapterNo} 章
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </section>
        )}
      </div>
    </AppShell>
  )
}
