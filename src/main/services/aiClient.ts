import { net } from 'electron'
import type { AiSettings } from '@shared/schema/settings'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export class AiError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'AiError'
    this.code = code
  }
}

function endpointOf(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  if (trimmed.endsWith('/chat/completions')) return trimmed
  return `${trimmed}/chat/completions`
}

export interface ChatCompletionResult {
  content: string
  finishReason: string | null
}

export async function chatCompletionWithMeta(input: {
  settings: AiSettings
  apiKey: string | null
  messages: ChatMessage[]
  maxTokens?: number
}): Promise<ChatCompletionResult> {
  const { settings, apiKey, messages } = input

  if (!settings.baseUrl.trim() || !settings.model.trim()) {
    throw new AiError('AI_CONFIG', '请先在设置中填写 Base URL 和模型。')
  }

  const body: Record<string, unknown> = {
    model: settings.model,
    messages,
    temperature: 0.2,
    max_tokens: input.maxTokens ?? settings.maxOutputTokens,
    response_format: { type: 'json_object' }
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), settings.timeoutMs)

  const request = async (): Promise<Response> =>
    net.fetch(endpointOf(settings.baseUrl), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal
    })

  try {
    let response = await request()

    if (!response.ok && response.status === 400) {
      const text = await response.text()
      if (/response_format|json_object/i.test(text)) {
        delete body.response_format
        response = await request()
      } else {
        throw new AiError('AI_HTTP', `AI 接口返回 ${response.status}：${text.slice(0, 200)}`)
      }
    }

    if (!response.ok) {
      const text = await response.text()
      throw new AiError('AI_HTTP', `AI 接口返回 ${response.status}：${text.slice(0, 200)}`)
    }

    const payload = (await response.json()) as {
      choices?: Array<{
        message?: { content?: unknown }
        finish_reason?: string | null
      }>
    }
    const choice = payload.choices?.[0]
    const content = choice?.message?.content
    if (typeof content !== 'string' || content.trim() === '') {
      throw new AiError('AI_EMPTY', 'AI 返回了空内容。')
    }
    return {
      content,
      finishReason:
        typeof choice?.finish_reason === 'string' ? choice.finish_reason : null
    }
  } catch (error) {
    if (controller.signal.aborted) {
      throw new AiError('AI_TIMEOUT', 'AI 请求超时，请稍后重试或检查网络。')
    }
    if (error instanceof AiError) throw error
    throw new AiError('AI_NETWORK', `AI 请求失败：${(error as Error).message}`)
  } finally {
    clearTimeout(timer)
  }
}

export async function chatCompletion(input: {
  settings: AiSettings
  apiKey: string | null
  messages: ChatMessage[]
  maxTokens?: number
}): Promise<string> {
  const result = await chatCompletionWithMeta(input)
  return result.content
}

export function requireApiKey(settings: AiSettings, apiKey: string | null): string | null {
  const needsKey = settings.provider !== 'ollama'
  if (needsKey && !apiKey) {
    throw new AiError('AI_NO_KEY', '请先在设置中填写 API Key。')
  }
  return apiKey
}
