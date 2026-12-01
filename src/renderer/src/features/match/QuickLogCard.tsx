import { useState, type KeyboardEvent } from 'react'
import { Loader2, Send, Sparkles } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { cn } from '../../lib/format'

const EXAMPLES = [
  '今天看了同济大学高等数学第一章',
  '复习了 Python 函数与列表',
  '练习英语写作的段落结构'
]

export function QuickLogCard({
  value,
  onChange,
  onSubmit,
  loading,
  aiReady,
  aiError
}: {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  loading: boolean
  aiReady: boolean
  aiError?: string | null
}): React.JSX.Element {
  const [focused, setFocused] = useState(false)

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (!loading && value.trim()) onSubmit()
    }
  }

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-2xl border bg-gradient-to-br from-surface-hover to-surface p-5 transition-colors',
        focused ? 'border-accent-line' : 'border-line'
      )}
    >
      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-accent" />
        <h2 className="text-sm font-semibold text-fg">今天学了什么？</h2>
        <span
          className={cn(
            'ml-auto rounded-md border px-1.5 py-0.5 text-[10px]',
            aiReady
              ? 'border-info-line bg-info-soft text-info'
              : 'border-warning-line bg-warning-soft text-warning'
          )}
        >
          {aiReady ? 'AI 主导' : '本地模式'}
        </span>
      </div>

      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        rows={3}
        maxLength={1000}
        placeholder="用一句话记录今天学的内容，AI 会分析并给出推荐。Enter 分析，Shift + Enter 换行"
        className="w-full resize-none rounded-xl border border-line bg-surface-inset px-4 py-3 text-sm leading-6 text-fg outline-none placeholder:text-fg-subtle focus:border-accent-line focus:ring-2 focus:ring-accent-soft"
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={onSubmit} disabled={loading || !value.trim()}>
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {loading ? 'AI 分析中…' : 'AI 分析'}
        </Button>

        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => onChange(example)}
              className="rounded-lg border border-line bg-surface px-2 py-1 text-[11px] text-fg-muted transition hover:border-line-strong hover:text-fg-secondary"
            >
              {example}
            </button>
          ))}
        </div>

        {!aiReady ? (
          <span className="ml-auto text-[11px] text-fg-subtle">
            尚未配置 AI，将自动使用本地匹配
          </span>
        ) : null}
      </div>

      {aiError ? (
        <p className="mt-2 text-[11px] leading-5 text-warning">{aiError}</p>
      ) : null}
    </section>
  )
}
