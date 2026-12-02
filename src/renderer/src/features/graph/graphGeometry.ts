export const NODE_W = 116
export const NODE_H = 116
export const HANDLE_SLOTS = 3
export const PAD = 20
export const DOMAIN_TITLE_H = 28
export const DOMAIN_GAP_X = 96
export const DOMAIN_GAP_Y = 110

export function pickHandles(
  source: { x: number; y: number },
  target: { x: number; y: number },
  parallelIndex = 0
): { sourceHandle: string; targetHandle: string } {
  const slot = Math.abs(parallelIndex) % HANDLE_SLOTS
  if (Math.abs(target.x - source.x) < NODE_W / 2) {
    return target.y >= source.y
      ? { sourceHandle: 'source-bottom', targetHandle: 'target-top' }
      : { sourceHandle: 'source-top', targetHandle: 'target-bottom' }
  }
  return target.x > source.x
    ? { sourceHandle: `source-right-${slot}`, targetHandle: `target-left-${slot}` }
    : { sourceHandle: `source-left-${slot}`, targetHandle: `target-right-${slot}` }
}

export function packBlocks(
  blocks: Array<{ width: number; height: number }>,
  perRow = 1
): Array<{ x: number; y: number }> {
  const positions: Array<{ x: number; y: number }> = []
  let cursorX = 0
  let cursorY = 0
  let rowHeight = 0
  let column = 0

  for (const block of blocks) {
    if (column >= perRow) {
      column = 0
      cursorX = 0
      cursorY += rowHeight + DOMAIN_GAP_Y
      rowHeight = 0
    }
    positions.push({ x: cursorX, y: cursorY })
    cursorX += block.width + DOMAIN_GAP_X
    rowHeight = Math.max(rowHeight, block.height)
    column += 1
  }

  return positions
}
