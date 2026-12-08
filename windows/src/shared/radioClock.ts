import type { GTARadioStation, GTARadioTrack } from './types'

export function extractYouTubeVideoId(url: string): string {
  try {
    const parsed = new URL(url)
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.replace(/^\//, '').split('/')[0] || ''
    }
    const v = parsed.searchParams.get('v')
    if (v) return v
    const parts = parsed.pathname.split('/').filter(Boolean)
    const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live')
    if (embedIdx >= 0 && parts[embedIdx + 1]) return parts[embedIdx + 1]
  } catch {
    // ignore invalid url
  }
  return ''
}

export function estimateStationDuration(tracks: GTARadioTrack[]): number {
  if (!tracks.length) return 3600
  const lastStart = tracks[tracks.length - 1].start
  return Math.max(300, lastStart + 210)
}

/**
 * Deterministic live broadcast offset in seconds for a station at a given epoch timestamp.
 * Uses a per-station phase seed so stations don't all start at 00:00 simultaneously.
 */
export function computeBroadcastPosition(
  stationId: string,
  durationSeconds: number,
  nowMs: number = Date.now()
): number {
  const safeDuration = Math.max(60, Math.floor(durationSeconds))
  let hash = 2166136261
  for (let i = 0; i < stationId.length; i++) {
    hash ^= stationId.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const seedOffset = Math.abs(hash) % safeDuration
  const wallSeconds = Math.floor(nowMs / 1000)
  return (wallSeconds + seedOffset) % safeDuration
}

export function findTrackAtPosition(
  tracks: GTARadioTrack[],
  positionSeconds: number
): { index: number; track: GTARadioTrack | null } {
  if (!tracks.length) return { index: -1, track: null }
  const pos = Math.max(0, positionSeconds)
  let low = 0
  let high = tracks.length - 1
  let best = 0

  while (low <= high) {
    const mid = (low + high) >> 1
    if (tracks[mid].start <= pos) {
      best = mid
      low = mid + 1
    } else {
      high = mid - 1
    }
  }
  return { index: best, track: tracks[best] ?? null }
}

export function getStationLiveSnapshot(
  station: GTARadioStation,
  nowMs: number = Date.now(),
  overrideTime?: number
) {
  const duration = station.estimatedDuration || estimateStationDuration(station.tracks)
  const position =
    typeof overrideTime === 'number' && Number.isFinite(overrideTime)
      ? Math.max(0, overrideTime)
      : computeBroadcastPosition(station.id, duration, nowMs)
  const { index, track } = findTrackAtPosition(station.tracks, position)
  return {
    stationId: station.id,
    currentTime: position,
    duration,
    trackIndex: index,
    track
  }
}

export function formatTimestamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}
