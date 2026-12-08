const BILI_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export interface ResolvedBilibiliAudio {
  bvid: string
  cid: number
  duration: number
  audioUrl: string
  backupUrls: string[]
  mimeType: string
  bandwidth: number
}

interface CachedEntry {
  resolved: ResolvedBilibiliAudio
  expiresAt: number
}

export class BilibiliStreamService {
  private cookie = ''
  private cookieExpiresAt = 0
  private cidCache = new Map<string, { cid: number; duration: number }>()
  private streamCache = new Map<string, CachedEntry>()

  private async ensureCookie(): Promise<string> {
    if (this.cookie && Date.now() < this.cookieExpiresAt) {
      return this.cookie
    }
    try {
      const res = await fetch('https://www.bilibili.com', {
        headers: { 'User-Agent': BILI_UA }
      })
      const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
      if (setCookies.length > 0) {
        this.cookie = setCookies.map((c) => c.split(';')[0]).join('; ')
        this.cookieExpiresAt = Date.now() + 60 * 60 * 1000
      }
    } catch {
      // Proceed even without cookie
    }
    return this.cookie
  }

  private async getCid(bvid: string, cookie: string): Promise<{ cid: number; duration: number }> {
    const cached = this.cidCache.get(bvid)
    if (cached) return cached

    const res = await fetch(`https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`, {
      headers: {
        'User-Agent': BILI_UA,
        Referer: 'https://www.bilibili.com/',
        Cookie: cookie
      }
    })
    const json = (await res.json()) as {
      code: number
      message?: string
      data?: { cid: number; duration: number }
    }
    if (json.code !== 0 || !json.data?.cid) {
      throw new Error(`Bilibili view failed (${json.code}): ${json.message || 'no cid'}`)
    }
    const info = { cid: json.data.cid, duration: json.data.duration || 3600 }
    this.cidCache.set(bvid, info)
    return info
  }

  async resolveAudioStream(bvid: string, forceRefresh = false): Promise<ResolvedBilibiliAudio> {
    if (!forceRefresh) {
      const cached = this.streamCache.get(bvid)
      if (cached && Date.now() < cached.expiresAt) {
        return cached.resolved
      }
    }

    const cookie = await this.ensureCookie()
    const { cid, duration } = await this.getCid(bvid, cookie)

    const playUrl = `https://api.bilibili.com/x/player/playurl?bvid=${encodeURIComponent(bvid)}&cid=${cid}&fnval=16&fourk=0`
    const res = await fetch(playUrl, {
      headers: {
        'User-Agent': BILI_UA,
        Referer: `https://www.bilibili.com/video/${bvid}`,
        Cookie: cookie
      }
    })
    const json = (await res.json()) as {
      code: number
      message?: string
      data?: {
        dash?: {
          duration?: number
          audio?: Array<{
            id: number
            baseUrl?: string
            base_url?: string
            backupUrl?: string[]
            backup_url?: string[]
            bandwidth?: number
            mimeType?: string
            mime_type?: string
          }>
        }
      }
    }

    const audios = json.data?.dash?.audio ?? []
    if (json.code !== 0 || audios.length === 0) {
      throw new Error(`Bilibili DASH audio unavailable (${json.code}): ${json.message || 'empty'}`)
    }

    // Prefer highest-bandwidth audio track (typically 192kbps AAC/M4A)
    const sorted = [...audios].sort((a, b) => (b.bandwidth ?? 0) - (a.bandwidth ?? 0))
    const best = sorted[0]
    const primaryUrl = best.baseUrl || best.base_url || ''
    const backups = [
      ...(best.backupUrl || best.backup_url || []),
      ...sorted.slice(1).map((a) => a.baseUrl || a.base_url || '')
    ].filter((u) => Boolean(u) && u !== primaryUrl)

    if (!primaryUrl) {
      throw new Error('Bilibili DASH audio URL missing')
    }

    const resolved: ResolvedBilibiliAudio = {
      bvid,
      cid,
      duration: json.data?.dash?.duration || duration,
      audioUrl: primaryUrl,
      backupUrls: backups,
      mimeType: best.mimeType || best.mime_type || 'audio/mp4',
      bandwidth: best.bandwidth ?? 0
    }

    // Cache for 20 minutes (Bilibili CDN signed URLs stay valid ~2h)
    this.streamCache.set(bvid, {
      resolved,
      expiresAt: Date.now() + 20 * 60 * 1000
    })
    return resolved
  }

  async fetchVideoTitle(bvid: string): Promise<string | null> {
    try {
      const cookie = await this.ensureCookie()
      const res = await fetch(
        `https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(bvid)}`,
        {
          headers: {
            'User-Agent': BILI_UA,
            Referer: 'https://www.bilibili.com/',
            Cookie: cookie
          }
        }
      )
      const json = (await res.json()) as {
        code: number
        data?: { title?: string; cid?: number; duration?: number }
      }
      if (json.code === 0 && json.data?.title) {
        if (json.data.cid) {
          this.cidCache.set(bvid, { cid: json.data.cid, duration: json.data.duration || 3600 })
        }
        return json.data.title.trim()
      }
    } catch {
      // ignore network error
    }
    return null
  }

  invalidate(bvid: string): void {
    this.streamCache.delete(bvid)
  }
}
