import { describe, expect, it } from 'vitest'
import {
  createCursor,
  cursorIndex,
  moveCursor,
  neighborCategory,
  placeCursor
} from '../src/shared/navigation'

describe('navigation', () => {
  it('wraps around all 3 GTA6 categories cleanly', () => {
    expect(neighborCategory('vehicle', 1)).toBe('radio')
    expect(neighborCategory('radio', 1)).toBe('appleMusic')
    expect(neighborCategory('appleMusic', 1)).toBe('vehicle')
    expect(neighborCategory('vehicle', -1)).toBe('appleMusic')
  })

  it('computes shortest wrap-around path when placing cursor', () => {
    let c = createCursor(0)
    c = moveCursor(c, -1)
    expect(cursorIndex(c, 25)).toBe(24)

    const placed = placeCursor(c, 1, 25)
    expect(cursorIndex(placed, 25)).toBe(1)
    expect(placed.position - c.position).toBe(2) // wraps forward across 0 instead of going -23
  })
})
