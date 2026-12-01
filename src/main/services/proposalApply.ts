import type { GameConfig } from '@shared/schema/config'
import type { DomainId, EdgeId, NodeId } from '@shared/schema/data'
import type { ProposalAction } from '@shared/schema/analysis'
import type { LightUpResult, ProposalApplyResult } from '@shared/schema/ipc'
import { applyProposalAction } from '@shared/domain/proposals'
import type { DataStore } from '../storage/dataStore'

interface LedgerEntry {
  createdDomainIds: DomainId[]
  createdNodeIds: NodeId[]
  createdEdgeIds: EdgeId[]
  lightUp: LightUpResult | null
  revision: number
}

const LEDGER_LIMIT = 200

export class ProposalApplyService {
  private readonly ledger = new Map<string, LedgerEntry>()

  constructor(
    private readonly store: DataStore,
    private readonly config: GameConfig
  ) {}

  async apply(analysisId: string, action: ProposalAction): Promise<ProposalApplyResult> {
    const key = `${analysisId}:${action.actionId}`
    const existing = this.ledger.get(key)
    if (existing) {
      const state = this.store.getState()
      return {
        state,
        alreadyApplied: true,
        createdDomainIds: existing.createdDomainIds,
        createdNodeIds: existing.createdNodeIds,
        createdEdgeIds: existing.createdEdgeIds,
        lightUp: existing.lightUp ? { ...existing.lightUp, state } : null
      }
    }

    const { state, result } = await this.store.mutate((current, now) => {
      const outcome = applyProposalAction({
        state: current,
        action,
        config: this.config,
        now
      })
      return { next: outcome.state, result: outcome }
    })

    const lightUp: LightUpResult | null = result.lightUp
      ? { ...result.lightUp, state }
      : null

    const payload = {
      createdDomainIds: result.createdDomainIds,
      createdNodeIds: result.createdNodeIds,
      createdEdgeIds: result.createdEdgeIds,
      lightUp
    }

    this.remember(key, { ...payload, revision: state.revision })

    return {
      state,
      alreadyApplied: false,
      ...payload
    }
  }

  clear(): void {
    this.ledger.clear()
  }

  private remember(key: string, entry: LedgerEntry): void {
    if (this.ledger.size >= LEDGER_LIMIT) {
      const oldest = this.ledger.keys().next().value
      if (oldest !== undefined) this.ledger.delete(oldest)
    }
    this.ledger.set(key, entry)
  }
}
