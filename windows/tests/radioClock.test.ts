import { describe, expect, it } from 'vitest'
import {
  computeBroadcastPosition,
  extractYouTubeVideoId,
  findTrackAtPosition,
  formatTimestamp
} from '../src/shared/radioClock'

describe('radioClock', () => {
  it('extracts YouTube video IDs from watch and short URLs', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(extractYouTubeVideoId('https://youtu.be/abc123XYZ')).toBe('abc123XYZ')
    expect(extractYouTubeVideoId('invalid')).toBe('')
  })

  it('finds the active track by timestamp using binary search', () => {
    const tracks = [
      { start: 0, title: 'Track 1', artist: 'A' },
      { start: 200, title: 'Track 2', artist: 'B' },
      { start: 450, title: 'Track 3', artist: 'C' }
    ]
    expect(findTrackAtPosition(tracks, 0).track?.title).toBe('Track 1')
    expect(findTrackAtPosition(tracks, 199).track?.title).toBe('Track 1')
    expect(findTrackAtPosition(tracks, 200).track?.title).toBe('Track 2')
    expect(findTrackAtPosition(tracks, 999).track?.title).toBe('Track 3')
  })

  it('produces deterministic per-station broadcast offsets within bounds', () => {
    const now = 1_760_000_000_000
    const a = computeBroadcastPosition('flash-fm', 3600, now)
    const b = computeBroadcastPosition('v-rock', 3600, now)
    expect(a).toBeGreaterThanOrEqual(0)
    expect(a).toBeLessThan(3600)
    expect(a).not.toBe(b)
    expect(computeBroadcastPosition('flash-fm', 3600, now + 10_000)).toBe((a + 10) % 3600)
  })

  it('formats timestamps properly', () => {
    expect(formatTimestamp(65)).toBe('01:05')
    expect(formatTimestamp(3661)).toBe('1:01:01')
  })
})
