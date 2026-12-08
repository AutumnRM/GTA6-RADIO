import type { GTARadioStation, GTARadioTrack } from './types'

export interface BilibiliStationEntry {
  bvid: string
  durationSeconds: number
}

/**
 * Extract a valid Bilibili BV ID (e.g. "BV1EtyRzUEEy") from either a bare BV string
 * or a full bilibili.com video URL. Returns null if not found.
 */
export function extractBilibiliBvid(raw: string): string | null {
  if (!raw) return null
  const match = raw.trim().match(/\b(BV[0-9A-Za-z]{10,})\b/)
  return match ? match[1] : null
}

/**
 * Verified 1:1 Full Radio Station (with DJ commentary & commercials) Bilibili mirrors
 * from UP主 黎明杀机_沐色吖 — durations match Resources/GTARadio/*-tracks.json to the second.
 */
export const GTA6_BILIBILI_SOURCES: Record<string, BilibiliStationEntry> = {
  'afrobank-fm': { bvid: 'BV1d9ydzUEd2', durationSeconds: 8755 },
  'back-country-radio': { bvid: 'BV1hCyRzqEAX', durationSeconds: 5065 },
  'circoloco-records-radio': { bvid: 'BV1NqydzhEKs', durationSeconds: 6445 },
  'cocoteo-fm': { bvid: 'BV1jGydzmEU2', durationSeconds: 6549 },
  'dirty-south-classics': { bvid: 'BV1a6yRzzEaq', durationSeconds: 10454 },
  'emotion-98-3': { bvid: 'BV1g4ydzMEne', durationSeconds: 10961 },
  'flash-fm': { bvid: 'BV1EtyRzUEEy', durationSeconds: 20703 },
  'gloriana-blues-radio': { bvid: 'BV1JL1FzwExs', durationSeconds: 5384 },
  'honey-fm': { bvid: 'BV15Lydz1EzW', durationSeconds: 19778 },
  'kaleidoscope-fm': { bvid: 'BV1TvyZz6EjD', durationSeconds: 5266 },
  'la-ola': { bvid: 'BV1WdyRzbEZC', durationSeconds: 7853 },
  'leonida-jazz-radio': { bvid: 'BV12qyZzuE2D', durationSeconds: 10785 },
  'radio-on-u': { bvid: 'BV1Hu1FzKEd6', durationSeconds: 3006 },
  'stockyard-fm': { bvid: 'BV1Hg1FziEZP', durationSeconds: 9493 },
  'symphony-fm': { bvid: 'BV1toyfzLERW', durationSeconds: 8231 },
  'the-chamber-106-6': { bvid: 'BV1bayZzkER9', durationSeconds: 6642 },
  'the-sniper-of-la-perle': { bvid: 'BV1xRyRzFEtS', durationSeconds: 2388 },
  'the-vault-radio': { bvid: 'BV1xRyRzFEpW', durationSeconds: 5016 },
  'the-wipe': { bvid: 'BV1tZyfzCEAw', durationSeconds: 12020 },
  'thrillbilly-mud-club-radio': { bvid: 'BV1nG1FzPEz9', durationSeconds: 5022 },
  'v-rock': { bvid: 'BV1ZDydzDEpm', durationSeconds: 19236 },
  vcrr: { bvid: 'BV1ddydz7E79', durationSeconds: 16108 },
  'vice-city-fm': { bvid: 'BV1GnydzGEUL', durationSeconds: 22137 },
  wktt: { bvid: 'BV1eHyZzJE3S', durationSeconds: 6307 },
  'worldwide-fm': { bvid: 'BV1pT1FzqEx9', durationSeconds: 7233 }
}

const RADIO_MIRROR_PARK_TRACKS: GTARadioTrack[] = [
  { start: 32, title: 'Feel the Same', artist: 'Battle Tapes' },
  { start: 235, title: 'From Nowhere (Baardsen Remix)', artist: 'Dan Croll' },
  { start: 453, title: 'Lucky Boy (Outlines Remix)', artist: 'DJ Mehdi' },
  { start: 666, title: 'Dark Matter', artist: 'Feathers' },
  { start: 887, title: 'Jasmine (Demo)', artist: 'Jai Paul' },
  { start: 1104, title: 'Little White Lie', artist: 'Living Days' },
  { start: 1287, title: 'Sometimes', artist: 'Miami Horror' },
  { start: 1533, title: 'Heart in the Pipes (KAUF Remix)', artist: 'Tony Castles' },
  { start: 1756, title: 'So Many Details', artist: 'Toro y Moi' },
  { start: 1988, title: 'Shooting Holes', artist: 'Twin Shadow' },
  { start: 2201, title: 'Old Love / New Love', artist: 'Twin Shadow' },
  { start: 2425, title: 'Psychic City (Classixx Remix)', artist: 'Yacht' },
  { start: 2634, title: 'Boogie in Zero Gravity', artist: 'Black Strobe' },
  { start: 2878, title: 'Colours', artist: 'Age of Consent' },
  { start: 3084, title: 'The Set Up', artist: 'Favored Nations' },
  { start: 3303, title: 'Change of Coast', artist: 'Neon Indian' },
  { start: 3506, title: 'Nowhere To Go', artist: 'Nite Jewel' },
  { start: 3709, title: "Don't Come Close", artist: 'Yeasayer' },
  { start: 3905, title: 'Sleepwalking', artist: 'The Chain Gang of 1974' },
  { start: 4114, title: 'Do You Believe?', artist: 'Poolside' },
  { start: 4330, title: 'Shine a Light', artist: 'The C90s' },
  { start: 4571, title: 'High Pressure Dave', artist: 'HEALTH' },
  { start: 4779, title: 'In Real Life', artist: 'The Ruby Suns' },
  { start: 4983, title: 'Polish Girl', artist: 'Neon Indian' },
  { start: 5249, title: 'Truly Alive', artist: 'Sweet Valley' },
  { start: 5534, title: "When You're Out", artist: 'KAUF' },
  { start: 5798, title: 'Always', artist: 'Panama' },
  { start: 6012, title: 'Forget', artist: 'Twin Shadow' },
  { start: 6253, title: 'One Girl / One Boy', artist: '!!! (Chk Chk Chk)' },
  { start: 6451, title: 'Pharaohs', artist: 'SBTRKT feat. Roses Gabor' },
  { start: 6672, title: 'O.N.E.', artist: 'Yeasayer' },
  { start: 6965, title: 'New Beat', artist: 'Toro y Moi' },
  { start: 7205, title: 'The Drummer', artist: 'Niki & The Dove' },
  { start: 7421, title: 'Crystalfilm', artist: 'Little Dragon' },
  { start: 7676, title: 'Flutes', artist: 'Hot Chip' },
  { start: 8084, title: 'Living in America', artist: 'DOM' },
  { start: 8272, title: 'Hold On', artist: 'Holy Ghost!' },
  { start: 8646, title: 'Mesmerised', artist: 'Scenic' },
  { start: 8860, title: 'Strangers in the Wind', artist: 'Cut Copy' },
  { start: 9113, title: 'Heartbreak', artist: 'Age of Consent' }
]

export const GTA5_CLASSIC_STATIONS: GTARadioStation[] = [
  {
    id: 'radio-mirror-park',
    name: 'Radio Mirror Park',
    era: 'gta5',
    logoFilename: 'radio-mirror-park.png',
    bilibiliBvid: 'BV1uu4y1w7F9',
    sources: [
      {
        type: 'bilibili',
        url: 'https://www.bilibili.com/video/BV1uu4y1w7F9',
        bvid: 'BV1uu4y1w7F9'
      }
    ],
    tracks: RADIO_MIRROR_PARK_TRACKS,
    estimatedDuration: 9334
  },
  {
    id: 'non-stop-pop-fm',
    name: 'Non-Stop-Pop FM',
    era: 'gta5',
    logoFilename: 'non-stop-pop-fm.png',
    bilibiliBvid: 'BV1JM411i75e',
    sources: [
      {
        type: 'bilibili',
        url: 'https://www.bilibili.com/video/BV1JM411i75e',
        bvid: 'BV1JM411i75e'
      }
    ],
    tracks: [],
    estimatedDuration: 9998
  },
  {
    id: 'west-coast-classics',
    name: 'West Coast Classics',
    era: 'gta5',
    logoFilename: 'west-coast-classics.png',
    bilibiliBvid: 'BV1wu411r7H8',
    sources: [
      {
        type: 'bilibili',
        url: 'https://www.bilibili.com/video/BV1wu411r7H8',
        bvid: 'BV1wu411r7H8'
      }
    ],
    tracks: [],
    estimatedDuration: 11319
  }
]
