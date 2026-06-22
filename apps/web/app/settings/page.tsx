"use client"

import { useState, useEffect } from "react"
import { AppShell } from "@/components/layout/AppShell"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorAlert } from "@/components/business/ErrorAlert"
import { useLLMSettings, useSaveLLMSettings, useTestLLMSettings } from "@/lib/hooks"
import { CheckCircle2, XCircle, Eye, EyeOff, Loader2, Wifi, WifiOff, Settings2 } from "lucide-react"
import type { UpdateLLMSettingsInput } from "@novel-agent/shared"

export default function SettingsPage() {
  const { data: settings, isLoading, error, refetch } = useLLMSettings()
  const saveMutation = useSaveLLMSettings()
  const testMutation = useTestLLMSettings()

  const [provider, setProvider] = useState("mock")
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1")
  const [apiKey, setApiKey] = useState("")
  const [model, setModel] = useState("mock-model")
  const [showKey, setShowKey] = useState(false)
  const [initialized, setInitialized] = useState(false)

  // Initialize form from settings data (once)
  useEffect(() => {
    if (settings && !initialized) {
      setProvider(settings.provider || "mock")
      setBaseUrl(settings.baseUrl || "https://api.openai.com/v1")
      setModel(settings.model || "mock-model")
      setApiKey("")
      setInitialized(true)
    }
  }, [settings, initialized])

  if (isLoading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-2xl p-6 space-y-6">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </AppShell>
    )
  }

  if (error) {
    return (
      <AppShell>
        <div className="p-6">
          <ErrorAlert message={error.message} onRetry={() => refetch()} />
        </div>
      </AppShell>
    )
  }

  const hasApiKey = settings?.hasApiKey || Boolean(apiKey)
  const isConfigured = hasApiKey && provider !== "mock"

  const handleSave = () => {
    const input: UpdateLLMSettingsInput = {
      provider: provider || "mock",
      baseUrl: baseUrl || undefined,
      model: model || "mock-model",
      ...(apiKey ? { apiKey } : {}),
    }
    saveMutation.mutate(input)
  }

  const handleTest = () => {
    const input: UpdateLLMSettingsInput = {
      provider: provider || "mock",
      baseUrl: baseUrl || undefined,
      model: model || "mock-model",
      ...(apiKey ? { apiKey } : {}),
    }
    testMutation.mutate(input)
  }

  const testResult = testMutation.data

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15">
            <Settings2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">模型设置</h1>
            <p className="text-sm text-muted-foreground">配置 AI 大模型接口，保存后用于所有项目生成</p>
          </div>
        </div>

        {/* Status Card */}
        <Card className={isConfigured ? "border-emerald-500/30" : "border-amber-500/30"}>
          <CardContent className="flex items-center gap-3 pt-6">
            {isConfigured ? (
              <>
                <Wifi className="h-5 w-5 text-emerald-400" />
                <div className="flex-1">
                  <p className="font-medium text-emerald-300">模型已配置</p>
                  <p className="text-sm text-muted-foreground">{provider} · {model || "默认模型"} · {baseUrl}</p>
                </div>
                <Badge variant="success">可用</Badge>
              </>
            ) : (
              <>
                <WifiOff className="h-5 w-5 text-amber-400" />
                <div className="flex-1">
                  <p className="font-medium text-amber-300">模型未配置</p>
                  <p className="text-sm text-muted-foreground">当前使用 Mock 模式，不会调用真实 AI</p>
                </div>
                <Badge variant="warning">Mock</Badge>
              </>
            )}
          </CardContent>
        </Card>

        {/* Settings Form */}
        <Card>
          <CardHeader>
            <CardTitle>接口配置</CardTitle>
            <CardDescription>支持 OpenAI 兼容接口（如 DeepSeek、通义千问等）</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>接口类型</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={provider === "mock" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setProvider("mock")}
                >
                  Mock (测试)
                </Button>
                <Button
                  type="button"
                  variant={provider === "openai" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setProvider("openai")}
                >
                  OpenAI 兼容
                </Button>
              </div>
            </div>

            {provider === "openai" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="baseUrl">接口地址</Label>
                  <Input
                    id="baseUrl"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder="https://api.openai.com/v1"
                  />
                  <p className="text-xs text-muted-foreground">OpenAI 兼容的 API Base URL</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="apiKey">API Key</Label>
                  <div className="flex gap-2">
                    <Input
                      id="apiKey"
                      type={showKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={settings?.hasApiKey ? "已配置，留空保持不变" : "输入 API Key"}
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setShowKey(!showKey)}
                    >
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="model">模型名称</Label>
                  <Input
                    id="model"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="例如：deepseek-chat, gpt-4o-mini"
                  />
                </div>
              </>
            )}

            <Separator />

            {/* Test Result */}
            {testResult && (
              <div className={`flex items-center gap-2 rounded-lg p-3 text-sm ${testResult.success ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/30" : "bg-destructive/10 text-destructive border border-destructive/30"}`}>
                {testResult.success ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                <span>
                  {testResult.success
                    ? `连接成功 (${testResult.provider} / ${testResult.model})`
                    : `连接失败: ${testResult.error || "未知错误"}`}
                </span>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              <Button onClick={handleSave} loading={saveMutation.isPending} disabled={saveMutation.isPending}>
                保存配置
              </Button>
              {provider === "openai" && (
                <Button variant="outline" onClick={handleTest} loading={testMutation.isPending} disabled={testMutation.isPending}>
                  测试连接
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
