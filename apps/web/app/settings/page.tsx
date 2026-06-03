"use client"

import { useEffect, useState } from "react"

const API = "http://localhost:3001/api"

interface LLMConfig {
  provider: string
  model: string
  apiKey: string
  baseUrl: string
}

interface TestResult {
  success: boolean
  error?: string
  model?: string
}

export default function SettingsPage() {
  const [provider, setProvider] = useState("mock")
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1")
  const [apiKey, setApiKey] = useState("")
  const [model, setModel] = useState("mock-model")
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [message, setMessage] = useState("")
  const [testResult, setTestResult] = useState<TestResult | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadConfig()
  }, [])

  const loadConfig = async () => {
    try {
      const res = await fetch(API + "/llm-settings")
      const data = await res.json()
      if (data.success) {
        const cfg = data.data as LLMConfig
        setProvider(cfg.provider)
        setBaseUrl(cfg.baseUrl)
        setApiKey(cfg.apiKey)
        setModel(cfg.model)
      }
    } catch (e) {
      // ignore
    }
    setLoading(false)
  }

  const handleSave = async () => {
    setSaving(true)
    setMessage("")
    setTestResult(null)
    try {
      const res = await fetch(API + "/llm-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, baseUrl, apiKey, model }),
      })
      const data = await res.json()
      if (data.success) {
        setMessage("配置已保存")
        const cfg = data.data as LLMConfig
        setApiKey(cfg.apiKey)
      } else {
        setMessage(data.error?.message || "保存失败")
      }
    } catch (e) {
      setMessage("保存失败")
    }
    setSaving(false)
  }

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await fetch(API + "/llm-settings/test", { method: "POST" })
      const data = await res.json()
      if (data.success) {
        setTestResult(data.data)
      }
    } catch (e) {
      setTestResult({ success: false, error: String(e) })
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
        <h1 className="text-2xl font-bold">LLM 配置</h1>
        <a href="/projects" className="text-sm text-slate-400 hover:text-slate-200 transition">返回</a>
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
            <input type={showKey ? "text" : "password"} value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="sk-..." className="w-full bg-slate-700 rounded-lg px-3 py-2 pr-16 text-sm border border-slate-600 focus:border-indigo-500 outline-none" />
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
          <button onClick={handleSave} disabled={saving} className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-600 rounded-lg text-sm font-medium transition">{saving ? "保存中..." : "保存配置"}</button>
          <button onClick={handleTest} disabled={testing} className="flex-1 py-2.5 bg-slate-700 hover:bg-slate-600 disabled:bg-slate-600 border border-slate-600 rounded-lg text-sm font-medium transition">{testing ? "测试中..." : "测试连接"}</button>
        </div>

        {testResult && (
          <div className={"rounded-lg p-4 text-sm " + (testResult.success ? "bg-green-900/20 border border-green-700/30 text-green-400" : "bg-red-900/20 border border-red-700/30 text-red-400")}>
            {testResult.success ? "连接成功 (model: " + testResult.model + ")" : "连接失败: " + testResult.error}
          </div>
        )}
      </div>
    </div>
  )
}
