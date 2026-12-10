import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { app, dialog, ipcMain, Menu, nativeImage, protocol, session, Tray } from 'electron'
import { extractBilibiliBvid } from '../shared/bilibiliCatalog'
import { createInitialVehicleStates } from '../shared/defaults'
import {
  computeBroadcastPosition,
  findTrackAtPosition,
  getStationLiveSnapshot
} from '../shared/radioClock'
import { resolveVehicleIdentity } from '../shared/vehicleIdentity'
import type {
  ActivePlaybackMode,
  AppSettings,
  AppleMusicPlaylistItem,
  AppleMusicState,
  GTARadioStation,
  OverlayDynamicState,
  OverlayStateSnapshot,
  PlaybackTimeline,
  QuickAppItem,
  VehicleControlId,
  VehicleControlRuntimeState,
  VehicleHUDTelemetry
} from '../shared/types'
import { fetchAppleMusicLinkMetadata } from './appleMetadata'
import { BilibiliStreamService } from './bilibiliService'
import {
  getCustomLogosDir,
  loadGTARadioCatalog,
  resolveCustomLogoFile,
  resolveLogoFile,
  resolveResourcePath
} from './catalogService'
import { NativeBridge } from './nativeBridge'
import { SettingsStore } from './store'
import { WindowManager } from './windows'

// Allow YouTube IFrame audio playback without user gesture blocks
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'vi-logo',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
  }
])

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
}

const OVERLAY_ENTER_MS = 220
const OVERLAY_EXIT_MS = 180
const OVERLAY_HIDE_FALLBACK_MS = 380
const BACKDROP_READY_TIMEOUT_MS = 120

class RadioDialApp {
  private store!: SettingsStore
  private windows = new WindowManager()
  private native = new NativeBridge()
  private bilibili = new BilibiliStreamService()
  private tray: Tray | null = null
  private playSeq = 0
  private biliRetryCount = 0

  private stations: GTARadioStation[] = []
  private overlayVisible = false
  private overlayOpening = false
  private overlayClosing = false
  private cancelPendingOpen = false
  private holdSession = false
  private overlayOpenedAt = 0
  private presentationId = 0
  private backdropDataUrl: string | undefined = undefined
  private backdropSeq = 0
  private pendingBackdropWaiter: {
    seq: number
    resolve: () => void
    timer: NodeJS.Timeout
  } | null = null
  private overlayHideTimer: NodeJS.Timeout | null = null
  private volumeBumpTick = 0

  private playback: ActivePlaybackMode = { kind: 'off' }
  private timeline: PlaybackTimeline | null = null
  private appleMusic: AppleMusicState = {
    installed: true,
    sessionActive: false,
    playing: false,
    title: '',
    artist: '',
    album: '',
    thumbnailDataUrl: undefined,
    activePlaylistId: null,
    lastUpdated: 0
  }
  private telemetry: VehicleHUDTelemetry = {
    brand: 'ASUS',
    model: "ROG Zephyrus G16 24'",
    brandLogo: 'rog',
    ownership: 'REGISTERED',
    ownershipPreset: 'registered',
    fuel: { kind: 'acPower', percent: 100, charging: true },
    cpu: null,
    cpuTempC: null,
    memory: null,
    gpu: { load: null, vramUsedMb: null, vramTotalMb: null, vramPercent: null, tempC: null },
    audio: { name: 'Speakers', volume: 50, muted: false, sampleRate: 48000, outputCount: 1, devices: [] }
  }
  private vehicleStates: Record<VehicleControlId, VehicleControlRuntimeState> =
    createInitialVehicleStates()

  private timelineTicker: NodeJS.Timeout | null = null
  private suppressAutoSwitchUntil = 0

  private applyIdentityTelemetry(s: AppSettings): void {
    const identity = resolveVehicleIdentity(s)
    this.telemetry.brand = identity.brand
    this.telemetry.model = identity.model
    this.telemetry.brandLogo = s.brandLogo || 'rog'
    this.telemetry.ownershipPreset = s.ownershipPreset || 'registered'
    this.telemetry.ownership = identity.ownership
  }

  init(): void {
    this.store = new SettingsStore()
    this.applyIdentityTelemetry(this.store.get())
    this.reloadCatalog()
    this.registerLogoProtocol()
    this.setupYouTubeRefererFix()
    this.registerIpc()

    this.windows.createAll(this.store.get(), () => {
      // Dismiss when overlay loses focus (unless user is interacting with Program Guide in non-hold mode)
      if (this.overlayVisible && !this.holdSession) {
        this.dismissOverlay()
      }
    })

    this.setupTray()
    this.setupNativeBridge()
    this.startTimelineTicker()

    // Open Control Center App on normal launch (unless launchToTray or --tray / --open-overlay)
    if (process.argv.includes('--open-overlay')) {
      setTimeout(() => void this.showOverlay(false), 700)
    } else if (
      process.argv.includes('--open-settings') ||
      (!this.store.get().launchToTray && !process.argv.includes('--tray'))
    ) {
      setTimeout(() => this.windows.openSettings(), 350)
    }
  }

  private reloadCatalog(): void {
    const s = this.store.get()
    this.stations = loadGTARadioCatalog(
      s.customLogoDir,
      s.includeGTA5Classics,
      s.customStations ?? []
    )
    this.broadcastCatalog()
  }

  private broadcastCatalog(): void {
    this.windows.broadcast('vi:catalog', this.stations)
  }

  private setupYouTubeRefererFix(): void {
    const embedOrigin = 'https://com.radiodial.gta6hud/'
    const biliUa =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

    session.defaultSession.webRequest.onBeforeSendHeaders(
      {
        urls: [
          '*://*.youtube.com/*',
          '*://*.youtube-nocookie.com/*',
          '*://*.bilivideo.com/*',
          '*://*.bilivideo.cn/*',
          '*://*.hdslb.com/*',
          '*://*.akamaized.net/*'
        ]
      },
      (details, callback) => {
        const headers = { ...details.requestHeaders }
        if (/youtube(?:-nocookie)?\.com/i.test(details.url)) {
          if (!headers['Referer'] && !headers['referer']) {
            headers['Referer'] = embedOrigin
          }
        } else {
          // Bilibili DASH CDN requires Referer + desktop UA for HTTP 200/206 Range audio streaming
          headers['Referer'] = 'https://www.bilibili.com/'
          headers['User-Agent'] = biliUa
        }
        callback({ requestHeaders: headers })
      }
    )
  }

  private registerLogoProtocol(): void {
    protocol.handle('vi-logo', (req) => {
      try {
        const url = new URL(req.url)
        const filename = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
        const filePath =
          url.hostname === 'custom'
            ? resolveCustomLogoFile(filename)
            : resolveLogoFile(filename, this.store.get().customLogoDir)
        if (!filePath || !fs.existsSync(filePath)) {
          return new Response('Not found', { status: 404 })
        }
        const data = fs.readFileSync(filePath)
        const isWebpMagic =
          data.length >= 12 &&
          data.toString('ascii', 0, 4) === 'RIFF' &&
          data.toString('ascii', 8, 12) === 'WEBP'
        const ext = path.extname(filePath).toLowerCase()
        const mime = isWebpMagic
          ? 'image/webp'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.png'
              ? 'image/png'
              : ext === '.svg'
                ? 'image/svg+xml'
                : 'image/jpeg'
        return new Response(data, {
          status: 200,
          headers: { 'Content-Type': mime, 'Cache-Control': 'public, max-age=3600' }
        })
      } catch {
        return new Response('Error', { status: 500 })
      }
    })
  }

  private setupTray(): void {
    const icoPath = resolveResourcePath('icon.ico')
    const pngPath = resolveResourcePath('icon.png')
    const fallbackPath = resolveResourcePath('SelfRadio.png')
    const icon = fs.existsSync(icoPath)
      ? nativeImage.createFromPath(icoPath)
      : fs.existsSync(pngPath)
        ? nativeImage.createFromPath(pngPath).resize({ width: 32, height: 32 })
        : fs.existsSync(fallbackPath)
          ? nativeImage.createFromPath(fallbackPath).resize({ width: 16, height: 16 })
          : nativeImage.createEmpty()

    this.tray = new Tray(icon)
    this.tray.setToolTip('Radio DIAL VI — Alt+Q 唤出 HUD · 双击打开控制中心')
    this.tray.on('click', () => this.windows.openSettings())
    this.tray.on('double-click', () => this.windows.openSettings())
    this.refreshTrayMenu()
  }

  private refreshTrayMenu(): void {
    if (!this.tray) return
    const s = this.store.get()
    const menu = Menu.buildFromTemplate([
      {
        label: `Open GTA VI Radio (${s.shortcut.label})`,
        click: () => this.showOverlay(false)
      },
      { type: 'separator' },
      {
        label: 'Turn Off Radio',
        enabled: this.playback.kind !== 'off',
        click: () => void this.turnOff()
      },
      {
        label: s.miniPlayerEnabled ? 'Hide Mini Player' : 'Show Mini Player',
        type: 'checkbox',
        checked: s.miniPlayerEnabled,
        click: () => {
          this.updateSettings({ miniPlayerEnabled: !s.miniPlayerEnabled })
        }
      },
      { type: 'separator' },
      {
        label: '打开控制中心与设置...',
        click: () => this.windows.openSettings()
      },
      {
        label: '退出 Radio DIAL VI',
        click: () => {
          this.windows.setQuitting(true)
          this.shutdown()
          app.quit()
        }
      }
    ])
    this.tray.setContextMenu(menu)
  }

  private setupNativeBridge(): void {
    const settings = this.store.get()
    this.native.configureHotkey(settings.shortcutEnabled, settings.shortcut, settings.toggleMode)

    this.native.on('hotkey_down', () => {
      const s = this.store.get()
      if (!s.shortcutEnabled) return
      if (this.overlayVisible || this.overlayOpening) {
        this.dismissOverlay()
        return
      }
      void this.showOverlay(!s.toggleMode)
    })

    this.native.on('hotkey_up', () => {
      if ((this.overlayVisible || this.overlayOpening) && this.holdSession) {
        this.dismissOverlay()
      }
    })

    this.native.on('nav', (action: string) => {
      if (!this.overlayVisible) return
      if (action === 'escape') {
        this.dismissOverlay()
        return
      }
      this.windows.sendToOverlay('vi:nav', action)
    })

    this.native.on('apple_state', (data: Partial<AppleMusicState>) => {
      const prevApple = this.appleMusic
      const wasPlaying = prevApple.playing
      const nextThumb = data.thumbnailDataUrl || undefined
      const appleChanged =
        Boolean(data.installed ?? prevApple.installed) !== prevApple.installed ||
        Boolean(data.sessionActive ?? prevApple.sessionActive) !== prevApple.sessionActive ||
        Boolean(data.playing ?? prevApple.playing) !== prevApple.playing ||
        (data.title ?? prevApple.title) !== prevApple.title ||
        (data.artist ?? prevApple.artist) !== prevApple.artist ||
        (data.album ?? prevApple.album) !== prevApple.album ||
        nextThumb !== prevApple.thumbnailDataUrl

      this.appleMusic = {
        ...prevApple,
        ...data,
        thumbnailDataUrl: nextThumb,
        lastUpdated: Date.now()
      }

      let playbackChanged = false
      // Auto-switch from GTA Radio -> Apple Music if external Apple Music starts playing
      if (
        !wasPlaying &&
        this.appleMusic.playing &&
        Date.now() > this.suppressAutoSwitchUntil &&
        this.store.get().autoSwitchOnAppleMusic
      ) {
        if (this.playback.kind === 'gtaRadio') {
          this.windows.sendToAudioHost('vi:audio-cmd', { type: 'stop' })
          this.timeline = null
        }
        this.playback = {
          kind: 'appleMusic',
          playlistId: this.appleMusic.activePlaylistId ?? null,
          status: 'playing'
        }
        playbackChanged = true
        this.windows.syncMiniVisibility(this.store.get(), false)
        this.refreshTrayMenu()
      } else if (this.playback.kind === 'appleMusic') {
        const nextStatus = this.appleMusic.playing ? 'playing' : 'paused'
        if (this.playback.status !== nextStatus) {
          this.playback = { ...this.playback, status: nextStatus }
          playbackChanged = true
        }
      }

      if (playbackChanged || (appleChanged && this.windows.hasVisibleUiWindow())) {
        this.broadcastState()
      }
    })

    this.native.on(
      'telemetry',
      (data: Partial<VehicleHUDTelemetry> & { volumeChanged?: boolean }) => {
        const s = this.store.get()
        const identity = resolveVehicleIdentity(s)
        this.telemetry = {
          brand: identity.brand,
          model: identity.model,
          brandLogo: s.brandLogo || 'rog',
          ownershipPreset: s.ownershipPreset || 'registered',
          ownership: identity.ownership,
          fuel: data.fuel ?? this.telemetry.fuel,
          cpu: data.cpu ?? this.telemetry.cpu,
          cpuTempC: data.cpuTempC ?? this.telemetry.cpuTempC,
          memory: data.memory ?? this.telemetry.memory,
          gpu: data.gpu ?? this.telemetry.gpu,
          audio: data.audio ?? this.telemetry.audio
        }
        if (data.volumeChanged) {
          this.volumeBumpTick++
        }
        if (this.windows.hasVisibleUiWindow()) {
          this.broadcastState()
        }
      }
    )

    this.native.on(
      'vehicle_states',
      (states: Record<VehicleControlId, VehicleControlRuntimeState>) => {
        this.vehicleStates = { ...this.vehicleStates, ...states }
        if (this.windows.hasVisibleUiWindow()) {
          this.broadcastState()
        }
      }
    )

    this.native.start()
    // Pre-warm GDI+ backdrop capture once after startup so first Alt+Q is instant
    setTimeout(() => {
      const bounds = this.windows.getCursorDisplayPhysicalBounds()
      void this.native.captureBackdrop(bounds)
    }, 1200)
  }

  private startTimelineTicker(): void {
    this.timelineTicker = setInterval(() => {
      if (this.playback.kind === 'gtaRadio' && this.playback.status === 'playing') {
        const activeId = this.playback.stationId
        const station = this.stations.find((st) => st.id === activeId)
        if (station) {
          const nextTime = this.playback.currentTime + 1
          this.playback = { ...this.playback, currentTime: nextTime }
          const { index, track } = findTrackAtPosition(station.tracks, nextTime)
          this.timeline = {
            stationId: station.id,
            currentTime: nextTime,
            duration: this.playback.duration || station.estimatedDuration,
            trackIndex: index,
            track
          }
          if (this.windows.hasVisibleUiWindow()) {
            this.broadcastState()
          }
        }
      }
    }, 1000)
  }

  private getDynamicState(): OverlayDynamicState {
    return {
      visible: this.overlayVisible,
      holdSession: this.holdSession,
      openedAt: this.overlayOpenedAt,
      presentationId: this.presentationId,
      settings: this.store.get(),
      playback: this.playback,
      timeline: this.timeline,
      appleMusic: this.appleMusic,
      telemetry: this.telemetry,
      vehicleStates: this.vehicleStates,
      volumeBumpTick: this.volumeBumpTick
    }
  }

  private getSnapshot(): OverlayStateSnapshot {
    return {
      ...this.getDynamicState(),
      stations: this.stations
    }
  }

  private broadcastState(): void {
    this.windows.broadcast('vi:state', this.getDynamicState())
  }

  private clearOverlayHideTimer(): void {
    if (this.overlayHideTimer) {
      clearTimeout(this.overlayHideTimer)
      this.overlayHideTimer = null
    }
  }

  private clearPendingBackdropWaiter(): void {
    if (this.pendingBackdropWaiter) {
      clearTimeout(this.pendingBackdropWaiter.timer)
      const resolve = this.pendingBackdropWaiter.resolve
      this.pendingBackdropWaiter = null
      resolve()
    }
  }

  private waitForBackdropReady(seq: number): Promise<void> {
    this.clearPendingBackdropWaiter()
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this.pendingBackdropWaiter?.seq === seq) {
          this.pendingBackdropWaiter = null
        }
        resolve()
      }, BACKDROP_READY_TIMEOUT_MS)
      this.pendingBackdropWaiter = { seq, resolve, timer }
    })
  }

  private finishOverlayHide(): void {
    this.clearOverlayHideTimer()
    this.overlayClosing = false
    if (this.overlayVisible || this.overlayOpening) return
    this.windows.hideOverlay()
  }

  private async showOverlay(holding: boolean): Promise<void> {
    if (this.overlayOpening) return
    if (this.overlayVisible && !this.overlayClosing) {
      this.windows.showOverlayOnCursorDisplay(!holding)
      return
    }
    this.clearOverlayHideTimer()
    this.windows.cancelOverlayOpacityAnimation()

    const s = this.store.get()

    // If re-invoked while the exit animation is still running, seamlessly reverse mid-flight
    // without re-capturing a screenshot of our own fading overlay!
    if (this.overlayClosing && this.windows.isOverlayVisible()) {
      const canReuseBackdrop = s.blurMode !== 'gaussian' || Boolean(this.backdropDataUrl)
      if (this.windows.isOverlayOnCursorDisplay() && canReuseBackdrop) {
        this.overlayClosing = false
        this.overlayVisible = true
        this.holdSession = holding
        this.overlayOpenedAt = Date.now()
        this.presentationId++
        this.windows.showOverlayOnCursorDisplay(!holding)
        if (s.blurMode === 'acrylic') {
          this.windows.animateOverlayOpacity(1, OVERLAY_ENTER_MS)
        } else {
          this.windows.setOverlayOpacity(1)
        }
        this.broadcastState()
        return
      }
      // Monitor changed mid-close: hide cleanly before capturing the target monitor
      this.overlayClosing = false
      this.windows.hideOverlay()
    }

    this.overlayOpening = true
    this.overlayClosing = false
    this.cancelPendingOpen = false
    this.holdSession = holding

    const hwnd = this.windows.getOverlayHwnd()

    if (s.blurMode === 'gaussian') {
      this.windows.setOverlayOpacity(1)
      if (hwnd) void this.native.setWindowAcrylic(hwnd, false)
      const bounds = this.windows.getCursorDisplayPhysicalBounds()
      const captured = await this.native.captureBackdrop(bounds)
      if (this.cancelPendingOpen) {
        this.overlayOpening = false
        this.cancelPendingOpen = false
        this.holdSession = false
        this.native.resetHotkeyLatch()
        return
      }
      this.backdropDataUrl = captured || undefined
      // Upload & blur the backdrop in WebGL while the window is still hidden and at opacity: 0
      const seq = ++this.backdropSeq
      const readyPromise = this.backdropDataUrl
        ? this.waitForBackdropReady(seq)
        : Promise.resolve()
      this.windows.sendToOverlay('vi:backdrop', { dataUrl: this.backdropDataUrl, seq })
      await readyPromise
    } else if (s.blurMode === 'acrylic') {
      this.backdropDataUrl = undefined
      this.windows.sendToOverlay('vi:backdrop', { dataUrl: undefined, seq: ++this.backdropSeq })
      this.windows.setOverlayOpacity(0)
      const alpha = Math.round(Math.min(220, Math.max(20, 48 + s.darkness * 150)))
      const tint = ((alpha & 0xff) << 24) | 0x00181210
      if (hwnd) await this.native.setWindowAcrylic(hwnd, true, tint >>> 0)
    } else {
      this.windows.setOverlayOpacity(1)
      this.backdropDataUrl = undefined
      this.windows.sendToOverlay('vi:backdrop', { dataUrl: undefined, seq: ++this.backdropSeq })
      if (hwnd) void this.native.setWindowAcrylic(hwnd, false)
    }

    if (this.cancelPendingOpen) {
      this.overlayOpening = false
      this.cancelPendingOpen = false
      this.holdSession = false
      this.native.resetHotkeyLatch()
      return
    }

    this.overlayOpening = false
    this.overlayVisible = true
    this.holdSession = holding
    this.overlayOpenedAt = Date.now()
    this.presentationId++

    // Reveal the transparent (opacity: 0) window FIRST, then trigger the ease-in transition
    // in the renderer so DWM never flashes a stale opaque frame before animating!
    this.windows.showOverlayOnCursorDisplay(!holding)
    this.broadcastState()

    if (s.blurMode === 'acrylic') {
      this.windows.animateOverlayOpacity(1, OVERLAY_ENTER_MS)
    }
  }

  private dismissOverlay(immediate = false): void {
    if (this.overlayOpening) {
      this.cancelPendingOpen = true
      this.clearPendingBackdropWaiter()
    }
    const wasVisibleOrShowing = this.overlayVisible || this.windows.isOverlayVisible()
    this.overlayVisible = false
    this.holdSession = false
    this.native.resetHotkeyLatch()
    this.clearOverlayHideTimer()
    this.windows.cancelOverlayOpacityAnimation()

    if (immediate || !wasVisibleOrShowing) {
      this.overlayClosing = false
      this.windows.hideOverlay()
      this.broadcastState()
      return
    }

    // Smooth ease-out: immediately release mouse/focus so the desktop/game is interactive during fade-out
    this.overlayClosing = true
    this.windows.setOverlayInteractive(false)
    this.broadcastState()

    const s = this.store.get()
    if (s.blurMode === 'acrylic') {
      this.windows.animateOverlayOpacity(0, OVERLAY_EXIT_MS, () => {
        if (!this.overlayVisible && !this.overlayOpening && this.overlayClosing) {
          this.finishOverlayHide()
        }
      })
    }

    // Fallback safety timer guarantees the window hides even if the renderer misses transitionend
    this.overlayHideTimer = setTimeout(() => {
      this.finishOverlayHide()
    }, OVERLAY_HIDE_FALLBACK_MS)
  }

  private async playGTARadio(
    stationId: string,
    seekSeconds?: number,
    forceRefreshBili = false
  ): Promise<void> {
    const station = this.stations.find((s) => s.id === stationId)
    if (!station) return
    const reqSeq = ++this.playSeq
    if (!forceRefreshBili) {
      this.biliRetryCount = 0
    }

    // Mutual exclusion: pause Apple Music if it's currently playing
    if (this.appleMusic.playing) {
      this.suppressAutoSwitchUntil = Date.now() + 2500
      await this.native.sendAppleCommand('pause')
    }
    if (reqSeq !== this.playSeq) return

    const s = this.store.get()
    const duration = station.estimatedDuration
    const startSec =
      typeof seekSeconds === 'number'
        ? Math.max(0, Math.floor(seekSeconds))
        : computeBroadcastPosition(station.id, duration)

    const useBilibili =
      (station.era === 'gta5' || station.era === 'custom' || s.radioSource === 'bilibili') &&
      Boolean(station.bilibiliBvid)

    this.playback = {
      kind: 'gtaRadio',
      stationId: station.id,
      status: 'starting',
      currentTime: startSec,
      duration
    }
    this.timeline = getStationLiveSnapshot(station, Date.now(), startSec)
    this.windows.syncMiniVisibility(s, true)
    this.refreshTrayMenu()
    this.broadcastState()

    if (useBilibili && station.bilibiliBvid) {
      try {
        const resolved = await this.bilibili.resolveAudioStream(
          station.bilibiliBvid,
          forceRefreshBili
        )
        if (reqSeq !== this.playSeq) return
        const exactDur = resolved.duration || duration
        const safeStart =
          typeof seekSeconds === 'number'
            ? Math.min(Math.max(0, Math.floor(seekSeconds)), Math.max(0, exactDur - 2))
            : computeBroadcastPosition(station.id, exactDur)

        this.playback = {
          kind: 'gtaRadio',
          stationId: station.id,
          sourceEngine: 'bilibili',
          bitrateKbps: Math.round((resolved.bandwidth || 0) / 1000) || 128,
          status: 'starting',
          currentTime: safeStart,
          duration: exactDur
        }
        this.timeline = getStationLiveSnapshot(station, Date.now(), safeStart)
        this.windows.sendToAudioHost('vi:audio-cmd', {
          type: 'load',
          engine: 'bilibili',
          stationId: station.id,
          audioUrl: resolved.audioUrl,
          backupUrls: resolved.backupUrls,
          startSeconds: safeStart,
          duration: exactDur
        })
        this.broadcastState()
      } catch (err) {
        if (reqSeq !== this.playSeq) return
        const msg = err instanceof Error ? err.message : 'Bilibili audio stream error'
        this.playback = {
          kind: 'gtaRadio',
          stationId: station.id,
          status: 'error',
          currentTime: startSec,
          duration,
          error: msg
        }
        this.broadcastState()
      }
      return
    }

    const videoId = station.sources.find((src) => src.type === 'youtube')?.videoId ?? ''
    this.playback = {
      kind: 'gtaRadio',
      stationId: station.id,
      sourceEngine: 'youtube',
      status: 'starting',
      currentTime: startSec,
      duration
    }
    this.windows.sendToAudioHost('vi:audio-cmd', {
      type: 'load',
      engine: 'youtube',
      stationId: station.id,
      videoId,
      startSeconds: startSec,
      duration
    })
  }

  private async seekGTARadio(seconds: number): Promise<void> {
    if (this.playback.kind !== 'gtaRadio') return
    const activeId = this.playback.stationId
    const station = this.stations.find((s) => s.id === activeId)
    if (!station) return
    const pos = Math.max(0, Math.floor(seconds))
    this.playback = { ...this.playback, currentTime: pos }
    this.timeline = getStationLiveSnapshot(station, Date.now(), pos)
    this.windows.sendToAudioHost('vi:audio-cmd', { type: 'seek', startSeconds: pos })
    this.broadcastState()
  }

  private async toggleGTARadioPause(): Promise<void> {
    if (this.playback.kind !== 'gtaRadio') return
    if (this.playback.status === 'playing' || this.playback.status === 'starting') {
      this.playback = { ...this.playback, status: 'paused' }
      this.windows.sendToAudioHost('vi:audio-cmd', { type: 'pause' })
    } else {
      if (this.appleMusic.playing) {
        this.suppressAutoSwitchUntil = Date.now() + 2500
        await this.native.sendAppleCommand('pause')
      }
      this.playback = { ...this.playback, status: 'playing' }
      this.windows.sendToAudioHost('vi:audio-cmd', { type: 'resume' })
    }
    this.broadcastState()
  }

  private async playAppleMusicNowPlaying(): Promise<void> {
    if (this.playback.kind === 'gtaRadio') {
      this.windows.sendToAudioHost('vi:audio-cmd', { type: 'stop' })
      this.timeline = null
    }
    this.suppressAutoSwitchUntil = Date.now() + 2000
    this.appleMusic = { ...this.appleMusic, activePlaylistId: null }
    this.playback = { kind: 'appleMusic', playlistId: null, status: 'starting' }
    this.windows.syncMiniVisibility(this.store.get(), false)
    this.refreshTrayMenu()
    this.broadcastState()

    if (this.appleMusic.playing) {
      this.playback = { kind: 'appleMusic', playlistId: null, status: 'playing' }
      this.broadcastState()
    } else {
      await this.native.sendAppleCommand('play')
    }
  }

  private async playAppleMusicPlaylist(playlistId: string): Promise<void> {
    const playlist = this.store.get().appleMusicPlaylists.find((p) => p.id === playlistId)
    if (!playlist) return

    if (this.playback.kind === 'gtaRadio') {
      this.windows.sendToAudioHost('vi:audio-cmd', { type: 'stop' })
      this.timeline = null
    }

    this.suppressAutoSwitchUntil = Date.now() + 3000
    this.appleMusic = { ...this.appleMusic, activePlaylistId: playlist.id }
    this.playback = { kind: 'appleMusic', playlistId: playlist.id, status: 'starting' }
    this.windows.syncMiniVisibility(this.store.get(), false)
    this.refreshTrayMenu()
    this.broadcastState()

    await this.native.openApplePlaylist(playlist.deepLink)
  }

  private async turnOff(): Promise<void> {
    if (this.playback.kind === 'gtaRadio') {
      this.windows.sendToAudioHost('vi:audio-cmd', { type: 'stop' })
      this.timeline = null
    }
    if (this.appleMusic.playing) {
      this.suppressAutoSwitchUntil = Date.now() + 2500
      await this.native.sendAppleCommand('pause')
    }
    this.playback = { kind: 'off' }
    this.windows.syncMiniVisibility(this.store.get(), false)
    this.dismissOverlay()
    this.refreshTrayMenu()
  }

  private updateSettings(patch: Partial<AppSettings>): AppSettings {
    const prev = this.store.get()
    const next = this.store.update(patch)
    this.applyIdentityTelemetry(next)

    if (
      patch.shortcut !== undefined ||
      patch.shortcutEnabled !== undefined ||
      patch.toggleMode !== undefined
    ) {
      this.native.configureHotkey(next.shortcutEnabled, next.shortcut, next.toggleMode)
    }
    if (
      (patch.customLogoDir !== undefined && patch.customLogoDir !== prev.customLogoDir) ||
      (patch.includeGTA5Classics !== undefined &&
        patch.includeGTA5Classics !== prev.includeGTA5Classics) ||
      patch.customStations !== undefined
    ) {
      this.reloadCatalog()
      // If active station was deleted, stop playback cleanly
      if (
        this.playback.kind === 'gtaRadio' &&
        !this.stations.some((st) => st.id === (this.playback as { stationId: string }).stationId)
      ) {
        this.windows.sendToAudioHost('vi:audio-cmd', { type: 'stop' })
        this.timeline = null
        this.playback = { kind: 'off' }
      }
    }
    // If user switched audio source (Bilibili <-> YouTube) while a GTA6 station is active, seamlessly re-tune it
    if (
      patch.radioSource !== undefined &&
      patch.radioSource !== prev.radioSource &&
      this.playback.kind === 'gtaRadio'
    ) {
      const currentId = this.playback.stationId
      const currentPos = this.playback.currentTime
      const curStation = this.stations.find((st) => st.id === currentId)
      if (curStation && curStation.era !== 'gta5' && curStation.era !== 'custom') {
        void this.playGTARadio(currentId, currentPos)
      }
    }
    this.windows.syncMiniVisibility(next, this.playback.kind === 'gtaRadio')
    this.refreshTrayMenu()
    this.broadcastState()
    return next
  }

  private registerIpc(): void {
    ipcMain.handle('vi:get-state', () => this.getSnapshot())
    ipcMain.handle('vi:dismiss-overlay', () => this.dismissOverlay())
    ipcMain.on('vi:backdrop-ready', (_e, seq: number) => {
      if (this.pendingBackdropWaiter && this.pendingBackdropWaiter.seq === seq) {
        this.clearPendingBackdropWaiter()
      }
    })
    ipcMain.on('vi:overlay-hidden', (_e, presentationId: number) => {
      if (
        !this.overlayVisible &&
        !this.overlayOpening &&
        this.overlayClosing &&
        presentationId === this.presentationId &&
        this.store.get().blurMode !== 'acrylic'
      ) {
        this.finishOverlayHide()
      }
    })
    ipcMain.handle('vi:keep-overlay-open', () => {
      this.holdSession = false
      this.native.lockHotkeyOpen()
      this.windows.focusOverlayForInteraction()
      this.broadcastState()
    })
    ipcMain.handle('vi:open-overlay', () => this.showOverlay(false))
    ipcMain.handle('vi:open-settings', () => {
      this.dismissOverlay()
      this.windows.openSettings()
    })
    ipcMain.handle('vi:turn-off', () => this.turnOff())
    ipcMain.handle('vi:play-gta-radio', (_e, stationId: string, seekSec?: number) =>
      this.playGTARadio(stationId, seekSec)
    )
    ipcMain.handle('vi:seek-gta-radio', (_e, seconds: number) => this.seekGTARadio(seconds))
    ipcMain.handle('vi:toggle-gta-pause', () => this.toggleGTARadioPause())
    ipcMain.handle('vi:toggle-favorite', (_e, stationId: string) => {
      const current = this.store.get().favorites
      const next = current.includes(stationId)
        ? current.filter((id) => id !== stationId)
        : [stationId, ...current]
      this.updateSettings({ favorites: next })
    })
    ipcMain.handle('vi:play-apple-now-playing', () => this.playAppleMusicNowPlaying())
    ipcMain.handle('vi:play-apple-playlist', (_e, playlistId: string) =>
      this.playAppleMusicPlaylist(playlistId)
    )
    ipcMain.handle('vi:apple-cmd', async (_e, action: 'play' | 'pause' | 'toggle' | 'next' | 'previous') => {
      await this.native.sendAppleCommand(action)
    })
    ipcMain.handle('vi:vehicle-control', async (_e, id: VehicleControlId) => {
      this.vehicleStates[id] = { ...this.vehicleStates[id], busy: true }
      this.broadcastState()
      await this.native.triggerVehicleAction(id)
      this.vehicleStates[id] = { ...this.vehicleStates[id], busy: false }
      this.broadcastState()
    })
    ipcMain.handle('vi:set-audio-output', async (_e, deviceId?: string) => {
      await this.native.setAudioOutput(deviceId || '')
    })
    ipcMain.handle('vi:launch-quick-app', async (_e, appId: string) => {
      const item = this.store.get().quickApps.find((a) => a.id === appId)
      if (!item) return
      this.dismissOverlay()
      await this.native.launchQuickApp(item.exePath, item.args)
    })
    ipcMain.handle('vi:update-settings', (_e, patch: Partial<AppSettings>) =>
      this.updateSettings(patch)
    )
    ipcMain.handle('vi:pick-executable', async (): Promise<QuickAppItem | null> => {
      const result = await dialog.showOpenDialog({
        title: 'Select Application (.exe / .lnk)',
        properties: ['openFile'],
        filters: [
          { name: 'Applications', extensions: ['exe', 'lnk', 'bat', 'cmd'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      })
      if (result.canceled || !result.filePaths[0]) return null
      const exePath = result.filePaths[0]
      const name = path.basename(exePath, path.extname(exePath))
      const iconDataUrl = await this.native.extractExeIcon(exePath)
      return {
        id: crypto.randomUUID(),
        name,
        exePath,
        iconDataUrl: iconDataUrl || undefined
      }
    })
    ipcMain.handle('vi:pick-logo-dir', async (): Promise<string | null> => {
      const result = await dialog.showOpenDialog({
        title: 'Select GTA6 Station Logo Directory',
        properties: ['openDirectory']
      })
      if (result.canceled || !result.filePaths[0]) return null
      return result.filePaths[0]
    })
    ipcMain.handle(
      'vi:pick-station-image',
      async (): Promise<{ logoFilename: string; previewUrl: string } | null> => {
        const result = await dialog.showOpenDialog({
          title: '选择自定义电台封面图片',
          properties: ['openFile'],
          filters: [
            { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'svg'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        })
        if (result.canceled || !result.filePaths[0]) return null
        const srcPath = result.filePaths[0]
        const ext = (path.extname(srcPath) || '.png').toLowerCase()
        const logoFilename = `${crypto.randomUUID()}${ext}`
        const dir = getCustomLogosDir()
        fs.mkdirSync(dir, { recursive: true })
        fs.copyFileSync(srcPath, path.join(dir, logoFilename))
        return {
          logoFilename,
          previewUrl: `vi-logo://custom/${encodeURIComponent(logoFilename)}`
        }
      }
    )
    ipcMain.handle(
      'vi:resolve-bili-meta',
      async (_e, rawInput: string): Promise<{ bvid: string; title: string } | null> => {
        const bvid = extractBilibiliBvid(rawInput)
        if (!bvid) return null
        const title = (await this.bilibili.fetchVideoTitle(bvid)) || bvid
        return { bvid, title }
      }
    )
    ipcMain.handle(
      'vi:resolve-apple-playlist',
      async (_e, rawUrl: string): Promise<AppleMusicPlaylistItem | null> => {
        const meta = await fetchAppleMusicLinkMetadata(rawUrl)
        if (!meta) return null
        return {
          id: crypto.randomUUID(),
          name: meta.name,
          url: meta.webUrl,
          deepLink: meta.deepLink,
          artworkUrl: meta.artworkUrl
        }
      }
    )

    ipcMain.on(
      'vi:yt-event',
      (
        _e,
        ev: {
          type: 'ready' | 'playing' | 'paused' | 'buffering' | 'time' | 'error'
          stationId?: string
          currentTime?: number
          duration?: number
          message?: string
        }
      ) => {
        if (this.playback.kind !== 'gtaRadio') return
        const activeId = this.playback.stationId
        if (ev.stationId && ev.stationId !== activeId) return
        const station = this.stations.find((s) => s.id === activeId)
        if (!station) return

        const curTime =
          typeof ev.currentTime === 'number' && Number.isFinite(ev.currentTime)
            ? ev.currentTime
            : this.playback.currentTime
        const dur =
          typeof ev.duration === 'number' && ev.duration > 30
            ? ev.duration
            : this.playback.duration || station.estimatedDuration

        if (ev.type === 'playing') {
          this.biliRetryCount = 0
          this.playback = { ...this.playback, status: 'playing', currentTime: curTime, duration: dur }
        } else if (ev.type === 'paused') {
          this.playback = { ...this.playback, status: 'paused', currentTime: curTime, duration: dur }
        } else if (ev.type === 'buffering') {
          this.playback = { ...this.playback, status: 'starting', currentTime: curTime, duration: dur }
        } else if (ev.type === 'time') {
          this.playback = { ...this.playback, currentTime: curTime, duration: dur }
        } else if (ev.type === 'error') {
          if (
            this.playback.sourceEngine === 'bilibili' &&
            station.bilibiliBvid &&
            this.biliRetryCount < 2
          ) {
            this.biliRetryCount++
            this.bilibili.invalidate(station.bilibiliBvid)
            this.playback = {
              ...this.playback,
              status: 'starting',
              currentTime: curTime,
              duration: dur
            }
            this.broadcastState()
            void this.playGTARadio(station.id, curTime, true)
            return
          }
          this.playback = { ...this.playback, status: 'error', error: ev.message || 'Playback error' }
        }

        const { index, track } = findTrackAtPosition(station.tracks, curTime)
        this.timeline = {
          stationId: station.id,
          currentTime: curTime,
          duration: dur,
          trackIndex: index,
          track
        }
        if (ev.type !== 'time' || this.windows.hasVisibleUiWindow()) {
          this.broadcastState()
        }
      }
    )

    ipcMain.handle('vi:stow-mini', (_e, edge?: 'left' | 'right') => {
      const targetEdge = edge ?? this.store.get().miniPlayerEdge
      this.updateSettings({ miniPlayerDocked: true, miniPlayerEdge: targetEdge })
    })
    ipcMain.handle('vi:expand-mini', () => {
      this.updateSettings({ miniPlayerDocked: false })
    })
    ipcMain.on('vi:mini-drag-start', () => this.windows.startMiniDrag())
    ipcMain.on('vi:mini-drag-move', (_e, dx: number, dy: number) => this.windows.moveMiniDrag(dx, dy))
    ipcMain.on('vi:mini-drag-end', () => {
      const edge = this.windows.finishMiniDrag()
      if (edge) {
        this.updateSettings({ miniPlayerDocked: true, miniPlayerEdge: edge })
      }
    })
  }

  shutdown(): void {
    this.windows.setQuitting(true)
    this.clearOverlayHideTimer()
    this.clearPendingBackdropWaiter()
    this.windows.cancelOverlayOpacityAnimation()
    if (this.timelineTicker) {
      clearInterval(this.timelineTicker)
      this.timelineTicker = null
    }
    this.native.stop()
  }
}

const radioApp = new RadioDialApp()

app.whenReady().then(() => {
  radioApp.init()
})

app.on('second-instance', () => {
  radioApp['windows'].openSettings()
})

app.on('window-all-closed', () => {
  // Keep running in system tray
})

app.on('before-quit', () => {
  radioApp.shutdown()
})
