import { parseAppleMusicUrl } from '../shared/appleMusicUrl'

export interface AppleMusicMetadataResult {
  name: string
  webUrl: string
  deepLink: string
  artworkUrl?: string
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim()
}

function extractMeta(html: string, property: string): string | undefined {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i'
  )
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i'
  )
  const match = html.match(re1) || html.match(re2)
  return match?.[1] ? decodeHtmlEntities(match[1]) : undefined
}

export async function fetchAppleMusicLinkMetadata(
  rawUrl: string
): Promise<AppleMusicMetadataResult | null> {
  const parsed = parseAppleMusicUrl(rawUrl)
  if (!parsed) return null

  let name = parsed.fallbackName
  let artworkUrl: string | undefined

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 7000)
    const res = await fetch(parsed.webUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'
      }
    })
    clearTimeout(timer)
    if (res.ok) {
      const html = await res.text()
      const ogTitle = extractMeta(html, 'og:title') || extractMeta(html, 'twitter:title')
      const ogImage = extractMeta(html, 'og:image') || extractMeta(html, 'twitter:image')
      if (ogTitle) {
        // Strip trailing "on Apple Music" / "- Apple Music"
        const cleaned = ogTitle
          .replace(/\s*(?:on|[-–—])\s*Apple Music\s*$/i, '')
          .replace(/^‎+/, '')
          .trim()
        if (cleaned) name = cleaned
      }
      if (ogImage && /^https?:\/\//i.test(ogImage)) {
        artworkUrl = ogImage.replace(/\/\d+x\d+[^/]*\.(jpg|png|webp)$/i, '/600x600bb.$1')
      }
    }
  } catch {
    // Fallback to parsed slug name
  }

  return {
    name,
    webUrl: parsed.webUrl,
    deepLink: parsed.deepLink,
    artworkUrl
  }
}
