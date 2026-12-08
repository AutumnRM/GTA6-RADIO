import { describe, expect, it } from 'vitest'
import { parseAppleMusicUrl } from '../src/shared/appleMusicUrl'

describe('parseAppleMusicUrl', () => {
  it('converts https Apple Music playlist URLs into music:// deep links', () => {
    const parsed = parseAppleMusicUrl(
      'https://music.apple.com/us/playlist/vice-city-nights/pl.u-123456'
    )
    expect(parsed).not.toBeNull()
    expect(parsed?.deepLink).toBe(
      'music://music.apple.com/us/playlist/vice-city-nights/pl.u-123456'
    )
    expect(parsed?.fallbackName).toBe('Vice City Nights')
    expect(parsed?.kind).toBe('playlist')
  })

  it('normalizes music:// links and rejects non-Apple URLs', () => {
    const parsed = parseAppleMusicUrl('music://music.apple.com/cn/album/test-album/12345')
    expect(parsed?.webUrl).toBe('https://music.apple.com/cn/album/test-album/12345')
    expect(parseAppleMusicUrl('https://open.spotify.com/playlist/123')).toBeNull()
  })
})
