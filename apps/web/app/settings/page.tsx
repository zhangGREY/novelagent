"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { api } from "@/lib/api"
import { getErrorMessage } from "@/lib/utils"
import type { LLMSettingsDto, LLMSettingsTestResult } from "@novel-agent/shared"

export default function SettingsPage() {
  const [provider, setProvider] = useState("mock")
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1")
  const [apiKey, setApiKey] = useState("")
  const [model, setModel] = useState("mock-model")
  const [hasApiKey, setHasApiKey] = useState(false)
  const [apiKeyMasked, setApiKeyMasked] = useState("")
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [message, setMessage] = useState("")
  const [testResult, setTestResult] = useState<LLMSettingsTestResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadConfig = useCallback(async () => {
    try {
      const cfg = await api.getLLMSettings()
      setProvider(cfg.provider)
      setBaseUrl(cfg.baseUrl)
      setApiKey("")
      setModel(cfg.model)
      setHasApiKey(cfg.hasApiKey)
      setApiKeyMasked(cfg.apiKeyMasked || "")
    } catch (e: unknown) {
      setError(getErrorMessage(e, "加载配置失败"))
    }
    setLoading(false)
  }, [])

  useEffect(() => { loadConfig() }, [loadConfig])

  const handleSave = async () => {
    setSaving(true)
    setMessage("")
    setTestResult(null)
    try {
      const cfg: LLMSettingsDto = await api.saveLLMSettings({ provider, baseUrl, apiKey, model })
      setMessage("配置已保存")
      setApiKey("")
      setHasApiKey(cfg.hasApiKey)
      setApiKeyMasked(cfg.apiKeyMasked || "")
    } catch (e: unknown) {
      setMessage(getErrorMessage(e, "保存失败"))
    }
    setSaving(false)
  }

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const result = await api.testLLMSettings({ provider, baseUrl, apiKey, model })
      setTestResult(result)
    } catch (e: unknown) {
      setTestResult({ success: false, error: getErrorMessage(e, "连接测试失败") })
    }
    setTesting(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">大模型配置</h1>
          <p className="text-sm text-slate-400 mt-1">保存后会用于所有项目生成，API 重启后仍然生效。</p>
        </div>
        <Link href="/projects" className="text-sm text-slate-400 hover:text-slate-200 transition">返回</Link>
      </div>

      {error && <div className="rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      <div className={"rounded-xl p-4 border " + (provider === "mock" || hasApiKey ? "bg-emerald-900/20 border-emerald-700/30" : "bg-amber-900/20 border-amber-700/30")}>
        <div className="text-sm font-medium">{provider === "mock" || hasApiKey ? "模型配置可用" : "需要填写 API Key"}</div>
        <div className="text-xs text-slate-400 mt-1">{provider} / {model} / {baseUrl}</div>
        {apiKeyMasked && <div className="text-xs text-slate-500 mt-1">已保存 Key：{apiKeyMasked}</div>}
      </div>

      <div className="bg-slate-800/50 rounded-xl p-6 space-y-5 border border-slate-700">
        <div>
          <label className="block text-sm font-medium mb-2 text-slate-300">Provider</label>
          <select value={provider} onChange={(e) => setProvider(e.target.value)} className="w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 outline-none">
            <option value="mock">mock</option>
            <option value="openai">openai</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-slate-300">Base URL</label>
          <input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1" className="w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 outline-none" />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-slate-300">API Key</label>
          <div className="relative">
            <input type={showKey ? "text" : "password"} value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={hasApiKey ? "留空则继续使用已保存的 Key" : "输入 API Key"} className="w-full bg-slate-700 rounded-lg px-3 py-2 pr-16 text-sm border border-slate-600 focus:border-indigo-500 outline-none" />
            <button type="button" onClick={() => setShowKey(!showKey)} className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs text-slate-400 hover:text-slate-200 transition">{showKey ? "隐藏" : "显示"}</button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2 text-slate-300">Model</label>
          <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-4o" className="w-full bg-slate-700 rounded-lg px-3 py-2 text-sm border border-slate-600 focus:border-indigo-500 outline-none" />
        </div>

        {message && (
          <p className={message === "配置已保存" ? "text-green-400 text-sm" : "text-red-400 text-sm"}>{message}</p>
        )}

        <div className="flex gap-3">
          <button type="button" onClick={handleSave} disabled={saving} className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm font-medium transition">{saving ? "保存中..." : "保存配置"}</button>
          <button type="button" onClick={handleTest} disabled={testing} className="flex-1 py-2.5 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-600 border border-slate-600 rounded-lg text-sm font-medium transition">{testing ? "测试中..." : "测试连接"}</button>
        </div>

        {testResult && (
          <div className={"rounded-lg p-4 text-sm " + (testResult.success ? "bg-green-900/20 border border-green-700/30 text-green-400" : "bg-red-900/20 border border-red-700/30 text-red-400")}>
            {testResult.success ? "连接成功（" + testResult.provider + " / " + testResult.model + "）" : "连接失败: " + testResult.error}
          </div>
        )}
      </div>
    </div>
  )
}
