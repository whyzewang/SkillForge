import type { AiMatchResult } from '@shared/schema/ipc'
import type { LocalMatchResult, MatchCandidate } from '@shared/matching/localMatcher'
import { CheckCircle2, ChevronRight, Crown, Plus, Sparkles } from 'lucide-react'
import { EmptyState } from '../../components/common/EmptyState'
import { cn, DIFFICULTY_LABELS, DIFFICULTY_TONE } from '../../lib/format'
import { iconFor } from '../../lib/icons'
import type { NodePrefill } from '../editor/NodeEditorDialog'

interface MergedCandidate {
  candidate: MatchCandidate
  source: 'local' | 'ai'
}

const CONFIDENCE_LABEL: Record<MatchCandidate['confidence'], string> = {
  strong: '强匹配',
  possible: '可能匹配',
  weak: '弱匹配'
}

export function MatchResultsPanel({
  localResult,
  aiResult,
  utterance,
  onSelectCandidate,
  onCreateNew
}: {
  localResult: LocalMatchResult | null
  aiResult: AiMatchResult | null
  utterance: string
  onSelectCandidate: (nodeId: string) => void
  onCreateNew: (prefill: NodePrefill) => void
}): React.JSX.Element | null {
  if (!localResult && !aiResult) return null

  const merged = new Map<string, MergedCandidate>()
  for (const candidate of localResult?.candidates ?? []) {
    merged.set(candidate.nodeId, { candidate, source: 'local' })
  }
  for (const candidate of aiResult?.candidates ?? []) {
    merged.set(candidate.nodeId, { candidate, source: 'ai' })
  }
  const candidates = Array.from(merged.values()).sort(
    (a, b) => b.candidate.score - a.candidate.score
  )

  const aiCreate = aiResult?.createNew ?? null
  const shouldCreate =
    candidates.length === 0 || localResult?.shouldOfferCreate || aiCreate !== null

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-fg">匹配结果</h2>
        <span className="text-[11px] text-fg-muted">{utterance}</span>
      </div>

      {candidates.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="没有找到合适的节点"
          description="可以新建一个技能节点，或换个说法再试一次。"
          action={
            <CreateButton
              label="新建节点"
              onClick={() => onCreateNew({ title: utterance })}
            />
          }
        />
      ) : (
        <div className="space-y-2">
          {candidates.map(({ candidate, source }) => (
            <CandidateCard
              key={candidate.nodeId}
              candidate={candidate}
              source={source}
              onClick={() => onSelectCandidate(candidate.nodeId)}
            />
          ))}
        </div>
      )}

      {aiCreate ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-accent-line bg-accent-soft px-4 py-3">
          <Plus className="h-4 w-4 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-accent-text">
              AI 建议新建「{aiCreate.title}」
            </p>
            <p className="mt-0.5 truncate text-[11px] text-fg-muted">
              {aiCreate.reason || '现有节点中没有合适选项'}
            </p>
          </div>
          <CreateButton
            label="新建"
            onClick={() =>
              onCreateNew({
                title: aiCreate.title,
                domainId: aiCreate.domainId,
                difficulty: aiCreate.difficulty,
                stage: aiCreate.stage
              })
            }
          />
        </div>
      ) : null}

      {candidates.length > 0 && shouldCreate ? (
        <button
          type="button"
          onClick={() => onCreateNew({ title: utterance })}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line px-3 py-2.5 text-xs text-fg-muted transition hover:border-line-strong hover:text-fg-secondary"
        >
          <Plus className="h-3.5 w-3.5" />
          没有合适的？新建节点
        </button>
      ) : null}
    </section>
  )
}

function CreateButton({
  label,
  onClick
}: {
  label: string
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-accent-line bg-accent-soft px-2.5 py-1.5 text-[11px] font-medium text-accent-text transition hover:bg-accent-soft"
    >
      <Plus className="h-3 w-3" />
      {label}
    </button>
  )
}

function CandidateCard({
  candidate,
  source,
  onClick
}: {
  candidate: MatchCandidate
  source: 'local' | 'ai'
  onClick: () => void
}): React.JSX.Element {
  const Icon = iconFor(null)

  return (
    <button
      type="button"
      onClick={onClick}
      data-node-id={candidate.nodeId}
      className={cn(
        'group flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition',
        candidate.lit
          ? 'border-success-line bg-success-soft'
          : 'border-line bg-surface hover:border-accent-line hover:bg-accent-soft'
      )}
    >
      <div
        className={cn(
          'grid h-9 w-9 shrink-0 place-items-center rounded-lg border',
          candidate.lit
            ? 'border-success-line bg-success-soft text-success'
            : 'border-line bg-surface-hover text-fg-secondary'
        )}
      >
        <Icon className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium text-fg">
            {candidate.nodeTitle}
          </span>
          {candidate.difficulty === 'boss' ? (
            <Crown className="h-3.5 w-3.5 shrink-0 text-accent" />
          ) : null}
          {candidate.lit ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
          ) : null}
          {source === 'ai' ? (
            <span className="rounded border border-info-line bg-info-soft px-1 py-0.5 text-[9px] text-info">
              AI
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-[11px] text-fg-muted">
          {candidate.domainTitle} · {candidate.reason}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span
          className={cn(
            'rounded-md border px-1.5 py-0.5 text-[10px]',
            candidate.difficulty === 'boss'
              ? DIFFICULTY_TONE.boss
              : 'border-line bg-surface-hover text-fg-secondary'
          )}
        >
          {DIFFICULTY_LABELS[candidate.difficulty]}
        </span>
        <span
          className={cn(
            'text-[10px]',
            candidate.confidence === 'strong'
              ? 'text-success'
              : candidate.confidence === 'possible'
                ? 'text-accent'
                : 'text-fg-muted'
          )}
        >
          {CONFIDENCE_LABEL[candidate.confidence]} · {Math.round(candidate.score * 100)}%
        </span>
      </div>

      <ChevronRight className="h-4 w-4 shrink-0 text-fg-subtle transition group-hover:text-accent" />
    </button>
  )
}
