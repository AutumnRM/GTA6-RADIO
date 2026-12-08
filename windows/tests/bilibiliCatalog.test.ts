import { describe, expect, it } from 'vitest'
import { GTA5_CLASSIC_STATIONS, GTA6_BILIBILI_SOURCES } from '../src/shared/bilibiliCatalog'

describe('bilibiliCatalog', () => {
  it('provides valid Bilibili BV sources for all 25 GTA6 stations', () => {
    const entries = Object.entries(GTA6_BILIBILI_SOURCES)
    expect(entries.length).toBe(25)
    for (const [, entry] of entries) {
      expect(entry.bvid).toMatch(/^BV[a-zA-Z0-9]{10}$/)
      expect(entry.durationSeconds).toBeGreaterThan(1800)
    }
  })

  it('includes the 3 GTA5 classic stations with valid BV IDs and monotonic Radio Mirror Park tracks', () => {
    expect(GTA5_CLASSIC_STATIONS.map((s) => s.id)).toEqual([
      'radio-mirror-park',
      'non-stop-pop-fm',
      'west-coast-classics'
    ])
    for (const st of GTA5_CLASSIC_STATIONS) {
      expect(st.era).toBe('gta5')
      expect(st.bilibiliBvid).toMatch(/^BV[a-zA-Z0-9]{10}$/)
    }
    const rmp = GTA5_CLASSIC_STATIONS[0]
    expect(rmp.tracks.length).toBeGreaterThanOrEqual(40)
    for (let i = 1; i < rmp.tracks.length; i++) {
      expect(rmp.tracks[i].start).toBeGreaterThan(rmp.tracks[i - 1].start)
    }
  })
})
