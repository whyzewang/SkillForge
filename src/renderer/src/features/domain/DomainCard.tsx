import type { Domain, SkillNode } from '@shared/schema/data'
import { Crown, Flag, Sparkles } from 'lucide-react'
import { domainProgress } from '@shared/domain/progress'
import { ProgressRing } from '../../components/common/ProgressRing'
import { cn } from '../../lib/format'
import { iconFor } from '../../lib/icons'
import { domainAccentColor } from '../../lib/theme'
import { useUiStore } from '../../stores/uiStore'

export function DomainCard({
  domain,
  nodes,
  onOpen
}: {
  domain: Domain
  nodes: SkillNode[]
  onOpen: (domainId: string) => void
}): React.JSX.Element {
  const progress = domainProgress(domain.id, nodes)
  const Icon = iconFor(domain.icon)
  const ratio = progress.total > 0 ? progress.lit / progress.total : 0
  const resolved = useUiStore((store) => store.resolvedTheme)
  const accent = domainAccentColor(domain.color, resolved)

  return (
    <button
      type="button"
      onClick={() => onOpen(domain.id)}
      className="group relative overflow-hidden rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-line-strong hover:bg-surface-hover"
    >
      <div
        className="absolute inset-x-0 top-0 h-px opacity-70"
        style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
      />

      {progress.cleared ? (
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-success-line bg-success-soft px-2 py-0.5 text-[10px] text-success">
          <Flag className="h-3 w-3" />
          通关
        </span>
      ) : null}

      <div className="flex items-start gap-3">
        <div
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border"
          style={{
            borderColor: `${accent}55`,
            backgroundColor: `${accent}18`,
            color: accent
          }}
        >
          <Icon className="h-4.5 w-4.5" />
        </div>

        <div className="min-w-0 flex-1 pr-8">
          <p className="truncate text-sm font-semibold text-fg">{domain.title}</p>
          <p className="mt-0.5 line-clamp-1 text-[11px] text-fg-muted">
            {domain.description || '还没有简介'}
          </p>
        </div>

        <ProgressRing value={ratio} size={46} stroke={4} color={accent}>
          <span className="text-[10px] font-medium text-fg-secondary">
            {progress.lit}/{progress.total}
          </span>
        </ProgressRing>
      </div>

      <div className="mt-3 flex items-center gap-2 text-[10px] text-fg-muted">
        <span className="rounded-md border border-line px-1.5 py-0.5">
          {progress.total} 个节点
        </span>
        {progress.bossNode ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5',
              progress.bossLit
                ? 'border-accent-line bg-accent-soft text-accent-text'
                : 'border-line text-fg-muted'
            )}
          >
            <Crown className="h-3 w-3" />
            {progress.bossLit ? 'BOSS 已点亮' : 'BOSS 未点亮'}
          </span>
        ) : null}
        {progress.total === 0 ? (
          <span className="inline-flex items-center gap-1 text-fg-subtle">
            <Sparkles className="h-3 w-3" />
            等待第一个节点
          </span>
        ) : null}
      </div>
    </button>
  )
}
