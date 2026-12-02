import { describe, expect, it } from 'vitest'
import { packBlocks, pickHandles } from '@renderer/features/graph/graphGeometry'

describe('graph handles', () => {
  it('uses vertical handles for nodes in the same column', () => {
    expect(pickHandles({ x: 20, y: 100 }, { x: 20, y: 300 })).toEqual({
      sourceHandle: 'source-bottom',
      targetHandle: 'target-top'
    })
    expect(pickHandles({ x: 20, y: 300 }, { x: 20, y: 100 })).toEqual({
      sourceHandle: 'source-top',
      targetHandle: 'target-bottom'
    })
  })

  it('uses side handles and rotates slots for parallel edges', () => {
    expect(pickHandles({ x: 20, y: 100 }, { x: 300, y: 100 }, 0)).toEqual({
      sourceHandle: 'source-right-0',
      targetHandle: 'target-left-0'
    })
    expect(pickHandles({ x: 20, y: 100 }, { x: 300, y: 100 }, 2)).toEqual({
      sourceHandle: 'source-right-2',
      targetHandle: 'target-left-2'
    })
    expect(pickHandles({ x: 300, y: 100 }, { x: 20, y: 100 }, 1)).toEqual({
      sourceHandle: 'source-left-1',
      targetHandle: 'target-right-1'
    })
  })
})

describe('domain packing', () => {
  it('stacks domains vertically by default', () => {
    const positions = packBlocks([
      { width: 600, height: 400 },
      { width: 600, height: 500 },
      { width: 600, height: 300 }
    ])
    expect(positions[0]).toEqual({ x: 0, y: 0 })
    expect(positions[1]).toEqual({ x: 0, y: 510 })
    expect(positions[2]).toEqual({ x: 0, y: 1120 })
  })
})
