export interface ParsedAppleMusicLink {
  webUrl: string
  deepLink: string
  fallbackName: string
  kind: 'playlist' | 'album' | 'station' | 'song' | 'unknown'
}

export function parseAppleMusicUrl(raw: string): ParsedAppleMusicLink | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  let normalized = trimmed
  if (/^(music|itmss|itms):\/\//i.test(normalized)) {
    normalized = normalized.replace(/^(music|itmss|itms):\/\//i, 'https://')
  } else if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`
  }

  let parsed: URL
  try {
    parsed = new URL(normalized)
  } catch {
    return null
  }

  const host = parsed.hostname.toLowerCase()
  if (!host.endsWith('music.apple.com') && !host.endsWith('itunes.apple.com')) {
    return null
  }

  const segments = parsed.pathname.split('/').filter(Boolean)
  let kind: ParsedAppleMusicLink['kind'] = 'unknown'
  let slug = ''

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i].toLowerCase()
    if (seg === 'playlist' || seg === 'album' || seg === 'station' || seg === 'song') {
      kind = seg
      slug = segments[i + 1] ?? ''
      break
    }
  }

  const decodedSlug = (() => {
    try {
      return decodeURIComponent(slug)
    } catch {
      return slug
    }
  })()

  const fallbackName =
    decodedSlug && !/^pl\./i.test(decodedSlug) && !/^ra\./i.test(decodedSlug)
      ? decodedSlug
          .replace(/[-_]+/g, ' ')
          .replace(/\b\w/g, (ch) => ch.toUpperCase())
          .trim()
      : 'Apple Music Playlist'

  const webUrl = `https://${parsed.host}${parsed.pathname}${parsed.search}`
  const deepLink = `music://${parsed.host}${parsed.pathname}${parsed.search}`

  return { webUrl, deepLink, fallbackName, kind }
}
