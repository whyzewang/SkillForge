import { describe, expect, it } from 'vitest'
import type { DataFile } from '@shared/schema/data'
import type { CreateNodeAction } from '@shared/schema/analysis'
import { ProposalApplyService } from '@main/services/proposalApply'
import type { DataStore } from '@main/storage/dataStore'
import {
  makeConfig,
  makeDomain,
  makeNode,
  makeState
} from '../fixtures/factory'

class FakeStore {
  state: DataFile

  constructor(state: DataFile) {
    this.state = state
  }

  getState(): DataFile {
    return this.state
  }

  async mutate<T>(
    fn: (state: DataFile, now: Date) => { next: DataFile; result: T }
  ): Promise<{ state: DataFile; result: T }> {
    const { next, result } = fn(this.state, new Date('2026-01-05T10:00:00Z'))
    this.state = next
    return { state: next, result }
  }
}

function action(): CreateNodeAction {
  return {
    actionId: 'act_service_1',
    type: 'create_node',
    domainId: 'dom_test',
    node: {
      title: '服务测试节点',
      aliases: [],
      description: '',
      icon: null,
      difficulty: 'easy',
      xp: null,
      stage: 'beginner'
    },
    links: [],
    lightAfterCreate: true,
    confidence: 0.8,
    reason: ''
  }
}

describe('ProposalApplyService', () => {
  it('applies once and returns alreadyApplied on retry', async () => {
    const store = new FakeStore(
      makeState({
        domains: [makeDomain()],
        nodes: [makeNode('node_a')]
      })
    )
    const service = new ProposalApplyService(
      store as unknown as DataStore,
      makeConfig()
    )

    const first = await service.apply('ana_service', action())
    expect(first.alreadyApplied).toBe(false)
    expect(first.createdNodeIds).toHaveLength(1)
    expect(store.state.nodes).toHaveLength(2)

    const second = await service.apply('ana_service', action())
    expect(second.alreadyApplied).toBe(true)
    expect(second.state.nodes).toHaveLength(2)
    expect(second.createdNodeIds).toEqual(first.createdNodeIds)
  })

  it('clears the ledger', async () => {
    const store = new FakeStore(
      makeState({ domains: [makeDomain()], nodes: [makeNode('node_a')] })
    )
    const service = new ProposalApplyService(
      store as unknown as DataStore,
      makeConfig()
    )
    await service.apply('ana_service', action())
    service.clear()
    const again = await service.apply('ana_service', {
      ...action(),
      node: { ...action().node, title: '另一个节点' }
    })
    expect(again.alreadyApplied).toBe(false)
  })
})
