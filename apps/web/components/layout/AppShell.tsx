"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/cn"
import {
  BookOpen, Home, Settings, Database, ChevronLeft, ChevronRight,
  PenTool, LayoutDashboard, FileText, Stethoscope, Lightbulb,
  Menu, X, Sparkles,
} from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"

interface NavItem {
  label: string
  href: string
  icon: React.ElementType
}

const globalNav: NavItem[] = [
  { label: "首页", href: "/", icon: Home },
  { label: "项目列表", href: "/projects", icon: BookOpen },
  { label: "知识库", href: "/knowledge", icon: Database },
  { label: "模型设置", href: "/settings", icon: Settings },
]

function getProjectNav(projectId: string): NavItem[] {
  return [
    { label: "工作台", href: `/projects/${projectId}`, icon: LayoutDashboard },
    { label: "创意方案", href: `/projects/${projectId}/concepts`, icon: Lightbulb },
    { label: "大纲管理", href: `/projects/${projectId}/outline`, icon: FileText },
    { label: "诊断面板", href: `/projects/${projectId}/diagnostics`, icon: Stethoscope },
  ]
}

interface AppShellProps {
  children: ReactNode
  projectId?: string
}

export function AppShell({ children, projectId }: AppShellProps) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const projectNav = projectId ? getProjectNav(projectId) : []
  const allNav = projectId ? [...projectNav, ...globalNav] : globalNav

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/"
    // Exact match for list pages like /projects, prefix match for detail pages
    if (href === "/projects") return pathname === "/projects" || pathname === "/projects/"
    return pathname.startsWith(href)
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shadow-lg shadow-primary/25">
          <Sparkles className="h-4 w-4 text-primary-foreground" />
        </div>
        {!collapsed && (
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-tight">小说主创</span>
            <span className="text-[10px] text-muted-foreground">AI Creation Engine</span>
          </div>
        )}
      </div>

      <Separator />

      {/* Project nav */}
      {projectId && projectNav.length > 0 && (
        <nav className="flex-1 space-y-1 px-2 py-3">
          {!collapsed && (
            <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              项目
            </div>
          )}
          {projectNav.map((item) => {
            const Icon = item.icon
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200",
                  active
                    ? "bg-primary/15 text-primary shadow-sm"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active && "text-primary")} />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            )
          })}
        </nav>
      )}

      {projectId && <Separator />}

      {/* Global nav */}
      <nav className="flex-1 space-y-1 px-2 py-3">
        {!collapsed && projectId && (
          <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            全局
          </div>
        )}
        {globalNav.map((item) => {
          const Icon = item.icon
          const active = isActive(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200",
                active
                  ? "bg-primary/15 text-primary shadow-sm"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active && "text-primary")} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          )
        })}
      </nav>

      {/* Collapse toggle (desktop only) */}
      <div className="hidden border-t border-border p-2 lg:block">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setCollapsed(!collapsed)}
          className="w-full"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border bg-card/50 transition-all duration-300 lg:block",
          collapsed ? "w-16" : "w-56"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-56 border-r border-border bg-card transition-transform duration-300 lg:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="absolute right-2 top-4">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        {sidebarContent}
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center gap-4 border-b border-border bg-card/50 px-4 lg:px-6">
          {/* Mobile menu button */}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>

          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {projectId && (
              <>
                <Link href="/projects" className="hover:text-foreground transition-colors">项目</Link>
                <span>/</span>
              </>
            )}
            <span className="text-foreground font-medium">
              {getPageTitle(pathname, projectId)}
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={buttonVariants({ variant: "ghost", size: "icon" })}>
                  <PenTool className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href="/">
                    <Home className="mr-2 h-4 w-4" />
                    新建项目
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/projects">
                    <BookOpen className="mr-2 h-4 w-4" />
                    项目列表
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/knowledge">
                    <Database className="mr-2 h-4 w-4" />
                    知识库
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="mr-2 h-4 w-4" />
                    模型设置
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}

function getPageTitle(pathname: string, projectId?: string): string {
  if (pathname === "/") return "创建项目"
  if (pathname === "/projects") return "项目列表"
  if (pathname === "/knowledge") return "知识库"
  if (pathname === "/settings") return "模型设置"
  if (projectId) {
    if (pathname.includes("/concepts")) return "创意方案"
    if (pathname.includes("/outline")) return "大纲管理"
    if (pathname.includes("/diagnostics")) return "诊断面板"
    if (pathname.includes("/chapters")) return "章节详情"
    return "工作台"
  }
  return "小说主创"
}
