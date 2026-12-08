import fs from 'fs'
import path from 'path'
import { app } from 'electron'
import { GTA5_CLASSIC_STATIONS, GTA6_BILIBILI_SOURCES } from '../shared/bilibiliCatalog'
import { estimateStationDuration, extractYouTubeVideoId } from '../shared/radioClock'
import type {
  CustomRadioStationItem,
  GTARadioStation,
  GTARadioStationSource,
  GTARadioTrack
} from '../shared/types'

interface RawStation {
  id: string
  name: string
  logoFilename: string
  sources: Array<{ type: 'youtube'; url: string; trackList?: string }>
}

export function getResourcesBaseDir(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'app.asar.unpacked', 'resources')
  }
  return path.resolve(__dirname, '../../resources')
}

export function resolveResourcePath(...segments: string[]): string {
  const candidates = [
    path.join(getResourcesBaseDir(), ...segments),
    path.resolve(__dirname, '../../resources', ...segments),
    path.resolve(process.cwd(), 'resources', ...segments)
  ]
  for (const c of candidates) {
    if (fs.existsSync(c)) return c
  }
  return candidates[0]
}

export function getCustomLogosDir(): string {
  return path.join(app.getPath('userData'), 'custom-logos')
}

export function resolveCustomLogoFile(logoFilename?: string): string | null {
  if (!logoFilename) return null
  const safeName = path.basename(logoFilename)
  const full = path.join(getCustomLogosDir(), safeName)
  return fs.existsSync(full) ? full : null
}

export function resolveLogoFile(logoFilename: string, customLogoDir?: string): string | null {
  if (!logoFilename) return null
  const safeName = path.basename(logoFilename)
  const candidates: string[] = []
  if (customLogoDir && customLogoDir.trim()) {
    candidates.push(path.join(customLogoDir.trim(), safeName))
  }
  candidates.push(resolveResourcePath('GTARadio', 'Logos', safeName))
  candidates.push(path.resolve(__dirname, '../../logos', safeName))

  for (const file of candidates) {
    if (fs.existsSync(file)) return file
  }
  return null
}

export function loadGTARadioCatalog(
  customLogoDir?: string,
  includeGTA5Classics = true,
  customStations: CustomRadioStationItem[] = []
): GTARadioStation[] {
  const gtaDir = resolveResourcePath('GTARadio')
  const stationsFile = path.join(gtaDir, 'stations.json')
  const stations: GTARadioStation[] = []

  if (fs.existsSync(stationsFile)) {
    const rawStations: RawStation[] = JSON.parse(fs.readFileSync(stationsFile, 'utf-8'))
    for (const raw of rawStations) {
      const sources: GTARadioStationSource[] = (raw.sources ?? []).map((src) => ({
        type: src.type,
        url: src.url,
        videoId: extractYouTubeVideoId(src.url),
        trackList: src.trackList
      }))

      const bili = GTA6_BILIBILI_SOURCES[raw.id]
      if (bili) {
        sources.unshift({
          type: 'bilibili',
          url: `https://www.bilibili.com/video/${bili.bvid}`,
          bvid: bili.bvid
        })
      }

      let tracks: GTARadioTrack[] = []
      const trackListName = sources.find((s) => s.trackList)?.trackList
      if (trackListName) {
        const fileName = trackListName.endsWith('.json') ? trackListName : `${trackListName}.json`
        const fullTrackPath = path.join(gtaDir, fileName)
        if (fs.existsSync(fullTrackPath)) {
          try {
            tracks = JSON.parse(fs.readFileSync(fullTrackPath, 'utf-8'))
          } catch {
            tracks = []
          }
        }
      }

      const hasLogo = Boolean(resolveLogoFile(raw.logoFilename, customLogoDir))
      stations.push({
        id: raw.id,
        name: raw.name,
        era: 'gta6',
        logoFilename: raw.logoFilename,
        logoUrl: hasLogo ? `vi-logo://station/${encodeURIComponent(raw.logoFilename)}` : undefined,
        bilibiliBvid: bili?.bvid,
        sources,
        tracks,
        estimatedDuration: bili?.durationSeconds || estimateStationDuration(tracks)
      })
    }
  } else {
    console.warn('[catalog] stations.json not found at', stationsFile)
  }

  if (includeGTA5Classics) {
    for (const classic of GTA5_CLASSIC_STATIONS) {
      const hasLogo = Boolean(resolveLogoFile(classic.logoFilename, customLogoDir))
      stations.push({
        ...classic,
        logoUrl: hasLogo
          ? `vi-logo://station/${encodeURIComponent(classic.logoFilename)}`
          : undefined
      })
    }
  }

  for (const item of customStations) {
    if (!item.id || !item.bilibiliBvid) continue
    const hasCustomLogo = Boolean(resolveCustomLogoFile(item.logoFilename))
    stations.push({
      id: item.id,
      name: (item.name || '').trim() || item.bilibiliBvid,
      era: 'custom',
      logoFilename: item.logoFilename || '',
      logoUrl:
        hasCustomLogo && item.logoFilename
          ? `vi-logo://custom/${encodeURIComponent(item.logoFilename)}`
          : undefined,
      bilibiliBvid: item.bilibiliBvid,
      sources: [
        {
          type: 'bilibili',
          url: `https://www.bilibili.com/video/${item.bilibiliBvid}`,
          bvid: item.bilibiliBvid
        }
      ],
      tracks: [],
      estimatedDuration: 3600
    })
  }

  return stations
}
