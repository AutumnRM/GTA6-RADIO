import type { VIRadioCategory } from './types'

export const CATEGORY_ORDER: readonly VIRadioCategory[] = ['vehicle', 'radio', 'appleMusic']

export function categoryLabel(category: VIRadioCategory): string {
  switch (category) {
    case 'vehicle':
      return 'VEHICLE'
    case 'radio':
      return 'RADIO'
    case 'appleMusic':
      return 'APPLE MUSIC'
  }
}

export function neighborCategory(current: VIRadioCategory, offset: number): VIRadioCategory {
  const idx = CATEGORY_ORDER.indexOf(current)
  const count = CATEGORY_ORDER.length
  const next = (((idx + offset) % count) + count) % count
  return CATEGORY_ORDER[next]
}

export interface VIRadioCursor {
  position: number
  placementId: number
}

export function createCursor(position = 0): VIRadioCursor {
  return { position, placementId: 0 }
}

export function cursorIndex(cursor: VIRadioCursor, count: number, offset = 0): number | null {
  if (count <= 0) return null
  return (((cursor.position + offset) % count) + count) % count
}

export function moveCursor(cursor: VIRadioCursor, offset: number): VIRadioCursor {
  if (offset === 0) return cursor
  return { ...cursor, position: cursor.position + offset }
}

export function shortestDistance(
  cursor: VIRadioCursor,
  target: number,
  count: number
): number | null {
  if (target < 0 || target >= count) return null
  const current = cursorIndex(cursor, count)
  if (current === null) return null
  let distance = target - current
  if (distance > count / 2) distance -= count
  if (distance < -count / 2) distance += count
  return distance
}

export function placeCursor(cursor: VIRadioCursor, target: number, count: number): VIRadioCursor {
  const offset = shortestDistance(cursor, target, count)
  if (offset === null || offset === 0) return cursor
  return {
    position: cursor.position + offset,
    placementId: cursor.placementId + 1
  }
}

export function getVisibleSlots(cursor: VIRadioCursor, radius = 3): number[] {
  const slots: number[] = []
  for (let pos = cursor.position - radius; pos <= cursor.position + radius; pos++) {
    slots.push(pos)
  }
  return slots
}
