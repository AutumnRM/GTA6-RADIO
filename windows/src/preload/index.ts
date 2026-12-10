import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppSettings,
  AppleMusicPlaylistItem,
  GTARadioStation,
  NativeNavAction,
  OverlayDynamicState,
  OverlayStateSnapshot,
  QuickAppItem,
  VehicleControlId
} from '../shared/types'

export interface VIRadioAPI {
  getState: () => Promise<OverlayStateSnapshot>
  onState: (cb: (state: OverlayDynamicState) => void) => () => void
  onCatalog: (cb: (stations: GTARadioStation[]) => void) => () => void
  onNav: (cb: (action: NativeNavAction) => void) => () => void
  onBackdrop: (cb: (payload: { dataUrl: string | undefined; seq: number }) => void) => () => void
  notifyBackdropReady: (seq: number) => void
  notifyOverlayHidden: (presentationId: number) => void
  setAudioOutput: (deviceId?: string) => Promise<void>
  dismissOverlay: () => Promise<void>
  keepOverlayOpen: () => Promise<void>
  openOverlay: () => Promise<void>
  openSettings: () => Promise<void>
  turnOff: () => Promise<void>
  playGTARadio: (stationId: string, seekSeconds?: number) => Promise<void>
  seekGTARadio: (seconds: number) => Promise<void>
  toggleGTARadioPause: () => Promise<void>
  toggleFavorite: (stationId: string) => Promise<void>
  playAppleMusicNowPlaying: () => Promise<void>
  playAppleMusicPlaylist: (playlistId: string) => Promise<void>
  appleMusicCommand: (action: 'play' | 'pause' | 'toggle' | 'next' | 'previous') => Promise<void>
  triggerVehicleControl: (id: VehicleControlId) => Promise<void>
  launchQuickApp: (appId: string) => Promise<void>
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>
  pickExecutable: () => Promise<QuickAppItem | null>
  pickLogoDirectory: () => Promise<string | null>
  pickStationImage: () => Promise<{ logoFilename: string; previewUrl: string } | null>
  resolveBilibiliMeta: (raw: string) => Promise<{ bvid: string; title: string } | null>
  resolveAppleMusicPlaylist: (url: string) => Promise<AppleMusicPlaylistItem | null>
  reportYouTubeEvent: (event: {
    type: 'ready' | 'playing' | 'paused' | 'buffering' | 'time' | 'error'
    stationId?: string
    currentTime?: number
    duration?: number
    message?: string
  }) => void
  onAudioCommand: (
    cb: (cmd: {
      type: 'load' | 'seek' | 'pause' | 'resume' | 'stop'
      engine?: 'bilibili' | 'youtube'
      stationId?: string
      videoId?: string
      audioUrl?: string
      backupUrls?: string[]
      startSeconds?: number
      duration?: number
    }) => void
  ) => () => void
  stowMiniPlayer: (edge?: 'left' | 'right') => Promise<void>
  expandMiniPlayer: () => Promise<void>
  startMiniDrag: () => void
  dragMiniMove: (dx: number, dy: number) => void
  dragMiniEnd: () => void
}

const api: VIRadioAPI = {
  getState: () => ipcRenderer.invoke('vi:get-state'),
  onState: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, state: OverlayDynamicState) => cb(state)
    ipcRenderer.on('vi:state', handler)
    return () => ipcRenderer.removeListener('vi:state', handler)
  },
  onCatalog: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, stations: GTARadioStation[]) => cb(stations)
    ipcRenderer.on('vi:catalog', handler)
    return () => ipcRenderer.removeListener('vi:catalog', handler)
  },
  onNav: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, action: NativeNavAction) => cb(action)
    ipcRenderer.on('vi:nav', handler)
    return () => ipcRenderer.removeListener('vi:nav', handler)
  },
  onBackdrop: (cb) => {
    const handler = (
      _e: Electron.IpcRendererEvent,
      payload: { dataUrl: string | undefined; seq: number }
    ) => cb(payload)
    ipcRenderer.on('vi:backdrop', handler)
    return () => ipcRenderer.removeListener('vi:backdrop', handler)
  },
  notifyBackdropReady: (seq) => ipcRenderer.send('vi:backdrop-ready', seq),
  notifyOverlayHidden: (presentationId) => ipcRenderer.send('vi:overlay-hidden', presentationId),
  setAudioOutput: (deviceId) => ipcRenderer.invoke('vi:set-audio-output', deviceId),
  dismissOverlay: () => ipcRenderer.invoke('vi:dismiss-overlay'),
  keepOverlayOpen: () => ipcRenderer.invoke('vi:keep-overlay-open'),
  openOverlay: () => ipcRenderer.invoke('vi:open-overlay'),
  openSettings: () => ipcRenderer.invoke('vi:open-settings'),
  turnOff: () => ipcRenderer.invoke('vi:turn-off'),
  playGTARadio: (stationId, seekSeconds) =>
    ipcRenderer.invoke('vi:play-gta-radio', stationId, seekSeconds),
  seekGTARadio: (seconds) => ipcRenderer.invoke('vi:seek-gta-radio', seconds),
  toggleGTARadioPause: () => ipcRenderer.invoke('vi:toggle-gta-pause'),
  toggleFavorite: (stationId) => ipcRenderer.invoke('vi:toggle-favorite', stationId),
  playAppleMusicNowPlaying: () => ipcRenderer.invoke('vi:play-apple-now-playing'),
  playAppleMusicPlaylist: (playlistId) =>
    ipcRenderer.invoke('vi:play-apple-playlist', playlistId),
  appleMusicCommand: (action) => ipcRenderer.invoke('vi:apple-cmd', action),
  triggerVehicleControl: (id) => ipcRenderer.invoke('vi:vehicle-control', id),
  launchQuickApp: (appId) => ipcRenderer.invoke('vi:launch-quick-app', appId),
  updateSettings: (patch) => ipcRenderer.invoke('vi:update-settings', patch),
  pickExecutable: () => ipcRenderer.invoke('vi:pick-executable'),
  pickLogoDirectory: () => ipcRenderer.invoke('vi:pick-logo-dir'),
  pickStationImage: () => ipcRenderer.invoke('vi:pick-station-image'),
  resolveBilibiliMeta: (raw) => ipcRenderer.invoke('vi:resolve-bili-meta', raw),
  resolveAppleMusicPlaylist: (url) => ipcRenderer.invoke('vi:resolve-apple-playlist', url),
  reportYouTubeEvent: (event) => ipcRenderer.send('vi:yt-event', event),
  onAudioCommand: (cb) => {
    const handler = (_e: Electron.IpcRendererEvent, cmd: Parameters<typeof cb>[0]) => cb(cmd)
    ipcRenderer.on('vi:audio-cmd', handler)
    return () => ipcRenderer.removeListener('vi:audio-cmd', handler)
  },
  stowMiniPlayer: (edge) => ipcRenderer.invoke('vi:stow-mini', edge),
  expandMiniPlayer: () => ipcRenderer.invoke('vi:expand-mini'),
  startMiniDrag: () => ipcRenderer.send('vi:mini-drag-start'),
  dragMiniMove: (dx, dy) => ipcRenderer.send('vi:mini-drag-move', dx, dy),
  dragMiniEnd: () => ipcRenderer.send('vi:mini-drag-end')
}

contextBridge.exposeInMainWorld('viRadio', api)
