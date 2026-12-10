import type { AppSettings, VehicleControlId, VehicleControlRuntimeState } from './types'

export const DEFAULT_SETTINGS: AppSettings = {
  deviceBrand: 'ASUS',
  deviceModel: "ROG Zephyrus G16 24'",
  brandLogo: 'rog',
  ownershipPreset: 'registered',
  ownershipText: '',
  ownershipDisplayMode: 'ownership',
  shortcutEnabled: true,
  shortcut: {
    alt: true,
    ctrl: false,
    shift: false,
    win: false,
    vk: 0x51, // 'Q'
    label: 'Alt + Q'
  },
  toggleMode: false,
  confirmMode: false,
  blurMode: 'gaussian',
  blurStrength: 0.78,
  chromaticAberration: 0.65,
  darkness: 0.14,
  showOverlayVideo: false,
  miniPlayerEnabled: false,
  miniPlayerOpacity: 1.0,
  miniPlayerDocked: false,
  miniPlayerEdge: 'right',
  selectionSoundEnabled: true,
  selectionSoundVolume: 0.72,
  customLogoDir: '',
  radioSource: 'bilibili',
  includeGTA5Classics: true,
  launchToTray: false,
  favorites: ['flash-fm', 'vice-city-fm', 'emotion-98-3', 'v-rock'],
  hiddenStations: [],
  customStations: [],
  quickApps: [],
  appleMusicPlaylists: [],
  autoSwitchOnAppleMusic: true,
  language: 'zh'
}

export const BUILTIN_VEHICLE_CONTROLS: Array<{ id: VehicleControlId; title: string }> = [
  { id: 'headlights', title: 'HEADLIGHTS' },
  { id: 'nightShift', title: 'NIGHT SHIFT' },
  { id: 'caffeine', title: 'CAFFEINE' },
  { id: 'vehicleLock', title: 'VEHICLE LOCK' },
  { id: 'audioOutput', title: 'AUDIO OUTPUT' }
]

export function createInitialVehicleStates(): Record<VehicleControlId, VehicleControlRuntimeState> {
  return {
    headlights: { id: 'headlights', status: 'AUTO', tone: 'auto' },
    nightShift: { id: 'nightShift', status: 'OFF', tone: 'neutral' },
    caffeine: { id: 'caffeine', status: 'OFF', tone: 'neutral' },
    vehicleLock: { id: 'vehicleLock', status: 'UNLOCKED', tone: 'neutral' },
    audioOutput: { id: 'audioOutput', status: 'SPEAKERS', tone: 'output' }
  }
}
