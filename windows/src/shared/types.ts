export type VIRadioCategory = 'vehicle' | 'radio' | 'appleMusic'

export type VehicleRadioStatus =
  | 'PLAYING'
  | 'TUNING'
  | 'BUFFERING'
  | 'PAUSED'
  | 'OFF'
  | 'NO SIGNAL'

export type VehicleControlId =
  | 'headlights'
  | 'nightShift'
  | 'caffeine'
  | 'vehicleLock'
  | 'audioOutput'

export interface VehicleControlRuntimeState {
  id: VehicleControlId
  status: string
  tone: 'auto' | 'active' | 'neutral' | 'output' | 'unavailable' | 'error'
  busy?: boolean
}

export interface QuickAppItem {
  id: string
  name: string
  exePath: string
  args?: string
  iconDataUrl?: string
}

export type VehicleCarouselItem =
  | { kind: 'control'; controlId: VehicleControlId; title: string }
  | { kind: 'app'; app: QuickAppItem }

export interface GTARadioTrack {
  start: number
  title: string
  artist: string
}

export type RadioAudioSource = 'bilibili' | 'youtube'

export interface GTARadioStationSource {
  type: 'youtube' | 'bilibili'
  url: string
  videoId?: string
  bvid?: string
  trackList?: string
}

export interface CustomRadioStationItem {
  id: string
  name: string
  bilibiliBvid: string
  logoFilename?: string
}

export interface GTARadioStation {
  id: string
  name: string
  era?: 'gta6' | 'gta5' | 'custom'
  logoFilename: string
  logoUrl?: string
  bilibiliBvid?: string
  sources: GTARadioStationSource[]
  tracks: GTARadioTrack[]
  estimatedDuration: number
}

export interface AppleMusicPlaylistItem {
  id: string
  name: string
  url: string
  deepLink: string
  artworkUrl?: string
}

export interface AppleMusicState {
  installed: boolean
  sessionActive: boolean
  playing: boolean
  title: string
  artist: string
  album: string
  thumbnailDataUrl?: string
  activePlaylistId?: string | null
  lastUpdated: number
}

export type AppleMusicCarouselItem =
  | { kind: 'nowPlaying'; id: 'apple-music-now-playing'; title: string }
  | { kind: 'playlist'; id: string; playlist: AppleMusicPlaylistItem }

export interface HotkeyBinding {
  alt: boolean
  ctrl: boolean
  shift: boolean
  win: boolean
  vk: number
  label: string
}

export type BlurMode = 'gaussian' | 'acrylic' | 'off'

export type BrandLogoId = 'rog' | 'asus' | 'apple' | 'pc'

export type OwnershipPreset =
  | 'registered'
  | 'registeredTo'
  | 'stolen'
  | 'unknown'
  | 'rented'
  | 'custom'

export type OwnershipDisplayMode = 'ownership' | 'devicePrefix'

export type NativeNavAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'hud_next'
  | 'confirm'
  | 'escape'
  | 'favorite'
  | 'audio_next'
  | 'apple_prev'
  | 'apple_next'

export interface AppSettings {
  deviceBrand: string
  deviceModel: string
  brandLogo: BrandLogoId
  ownershipPreset: OwnershipPreset
  ownershipText: string
  ownershipDisplayMode: OwnershipDisplayMode
  shortcutEnabled: boolean
  shortcut: HotkeyBinding
  toggleMode: boolean
  confirmMode: boolean
  blurMode: BlurMode
  blurStrength: number
  chromaticAberration: number
  darkness: number
  showOverlayVideo: boolean
  miniPlayerEnabled: boolean
  miniPlayerOpacity: number
  miniPlayerDocked: boolean
  miniPlayerEdge: 'left' | 'right'
  selectionSoundEnabled: boolean
  selectionSoundVolume: number
  customLogoDir: string
  radioSource: RadioAudioSource
  includeGTA5Classics: boolean
  launchToTray: boolean
  favorites: string[]
  hiddenStations: string[]
  customStations: CustomRadioStationItem[]
  quickApps: QuickAppItem[]
  appleMusicPlaylists: AppleMusicPlaylistItem[]
  autoSwitchOnAppleMusic: boolean
  language: 'zh' | 'en'
}

export interface AudioOutputDeviceInfo {
  id: string
  name: string
  isDefault: boolean
}

export interface VehicleHUDTelemetry {
  brand: string
  model: string
  brandLogo: BrandLogoId
  ownership: string
  ownershipPreset: OwnershipPreset
  fuel: {
    kind: 'battery' | 'acPower' | 'unavailable'
    percent: number | null
    charging: boolean
  }
  cpu: number | null
  cpuTempC: number | null
  memory: number | null
  gpu: {
    load: number | null
    vramUsedMb: number | null
    vramTotalMb: number | null
    vramPercent: number | null
    tempC: number | null
  }
  audio: {
    name: string
    volume: number | null
    muted: boolean
    sampleRate: number | null
    outputCount: number
    devices?: AudioOutputDeviceInfo[]
  }
}

export type ActivePlaybackMode =
  | { kind: 'off' }
  | {
      kind: 'gtaRadio'
      stationId: string
      sourceEngine?: 'bilibili' | 'youtube'
      bitrateKbps?: number
      status: 'starting' | 'playing' | 'paused' | 'error'
      currentTime: number
      duration: number
      error?: string
    }
  | {
      kind: 'appleMusic'
      playlistId?: string | null
      status: 'starting' | 'playing' | 'paused'
    }

export interface PlaybackTimeline {
  stationId: string
  currentTime: number
  duration: number
  trackIndex: number
  track: GTARadioTrack | null
}

export interface OverlayStateSnapshot {
  visible: boolean
  holdSession: boolean
  openedAt: number
  presentationId: number
  backdropDataUrl?: string
  settings: AppSettings
  stations: GTARadioStation[]
  playback: ActivePlaybackMode
  timeline: PlaybackTimeline | null
  appleMusic: AppleMusicState
  telemetry: VehicleHUDTelemetry
  vehicleStates: Record<VehicleControlId, VehicleControlRuntimeState>
  volumeBumpTick: number
}

export type OverlayDynamicState = Omit<OverlayStateSnapshot, 'stations' | 'backdropDataUrl'>
