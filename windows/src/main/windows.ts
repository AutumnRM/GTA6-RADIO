import fs from 'fs'
import path from 'path'
import { BrowserWindow, screen, shell } from 'electron'
import type { AppSettings } from '../shared/types'
import { resolveResourcePath } from './catalogService'

function loadRendererRoute(win: BrowserWindow, hash: string): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    win.loadURL(`${devUrl}#${hash}`)
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'), { hash })
  }
}

export class WindowManager {
  overlayWindow: BrowserWindow | null = null
  miniWindow: BrowserWindow | null = null
  edgeWindow: BrowserWindow | null = null
  settingsWindow: BrowserWindow | null = null

  private miniOriginStart: { x: number; y: number } | null = null
  private quitting = false
  private lastOverlayDisplayId: number | null = null
  private overlayNativeOpacity = 1
  private overlayOpacityTimer: NodeJS.Timeout | null = null

  setQuitting(value: boolean): void {
    this.quitting = value
  }

  private get preloadPath(): string {
    return path.join(__dirname, '../preload/index.js')
  }

  createAll(settings: AppSettings, onOverlayBlur: () => void): void {
    this.createOverlayWindow(onOverlayBlur)
    this.createMiniWindow(settings)
    this.createEdgeWindow(settings)
  }

  private createOverlayWindow(onOverlayBlur: () => void): void {
    const primary = screen.getPrimaryDisplay()
    const win = new BrowserWindow({
      x: primary.bounds.x,
      y: primary.bounds.y,
      width: primary.bounds.width,
      height: primary.bounds.height,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      alwaysOnTop: true,
      focusable: true,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        backgroundThrottling: false
      }
    })

    this.lastOverlayDisplayId = primary.id
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    loadRendererRoute(win, 'overlay')

    win.on('blur', () => {
      if (win.isVisible()) {
        onOverlayBlur()
      }
    })

    win.on('closed', () => {
      this.cancelOverlayOpacityAnimation()
      this.overlayWindow = null
    })

    this.overlayWindow = win
  }

  private createMiniWindow(settings: AppSettings): void {
    const area = screen.getPrimaryDisplay().workArea
    const width = 356
    const height = 200
    const win = new BrowserWindow({
      x: area.x + area.width - width - 20,
      y: area.y + area.height - height - 28,
      width,
      height,
      minWidth: 320,
      minHeight: 180,
      show: false,
      frame: false,
      transparent: true,
      resizable: true,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: true,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        backgroundThrottling: false
      }
    })

    win.setAlwaysOnTop(true, 'floating')
    win.setOpacity(Math.min(1, Math.max(0.2, settings.miniPlayerOpacity)))
    win.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url)
      return { action: 'deny' }
    })
    loadRendererRoute(win, 'mini')

    win.on('closed', () => {
      this.miniWindow = null
    })

    this.miniWindow = win
  }

  private createEdgeWindow(settings: AppSettings): void {
    const area = screen.getPrimaryDisplay().workArea
    const width = 37
    const height = 58
    const isLeft = settings.miniPlayerEdge === 'left'
    const win = new BrowserWindow({
      x: isLeft ? area.x : area.x + area.width - width,
      y: area.y + Math.round(area.height * 0.42),
      width,
      height,
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      focusable: false,
      hasShadow: false,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    win.setAlwaysOnTop(true, 'screen-saver')
    loadRendererRoute(win, 'edge')

    win.on('closed', () => {
      this.edgeWindow = null
    })

    this.edgeWindow = win
  }

  getCursorDisplayPhysicalBounds(): { x: number; y: number; width: number; height: number } {
    const cursor = screen.getCursorScreenPoint()
    const display = screen.getDisplayNearestPoint(cursor)
    const phys = screen.dipToScreenRect(null, display.bounds)
    return { x: phys.x, y: phys.y, width: phys.width, height: phys.height }
  }

  getOverlayHwnd(): number {
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return 0
    const buf = this.overlayWindow.getNativeWindowHandle()
    if (buf.length >= 8) {
      return Number(buf.readBigUInt64LE(0))
    }
    return buf.readUInt32LE(0)
  }

  isOverlayVisible(): boolean {
    return Boolean(this.overlayWindow && !this.overlayWindow.isDestroyed() && this.overlayWindow.isVisible())
  }

  isOverlayOnCursorDisplay(): boolean {
    const cursor = screen.getCursorScreenPoint()
    const display = screen.getDisplayNearestPoint(cursor)
    return this.lastOverlayDisplayId === display.id
  }

  setOverlayInteractive(interactive: boolean, focusOverlay?: boolean): void {
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return
    this.overlayWindow.setIgnoreMouseEvents(!interactive)
    if (!interactive) {
      this.overlayWindow.setFocusable(false)
    } else if (focusOverlay !== undefined) {
      this.overlayWindow.setFocusable(focusOverlay)
    }
  }

  cancelOverlayOpacityAnimation(): void {
    if (this.overlayOpacityTimer) {
      clearInterval(this.overlayOpacityTimer)
      this.overlayOpacityTimer = null
    }
  }

  setOverlayOpacity(opacity: number): void {
    this.cancelOverlayOpacityAnimation()
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return
    const clamped = Math.min(1, Math.max(0, opacity))
    if (Math.abs(clamped - this.overlayNativeOpacity) < 0.001) return
    this.overlayNativeOpacity = clamped
    this.overlayWindow.setOpacity(clamped)
  }

  animateOverlayOpacity(target: number, durationMs: number, onComplete?: () => void): void {
    this.cancelOverlayOpacityAnimation()
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) {
      onComplete?.()
      return
    }
    const clampedTarget = Math.min(1, Math.max(0, target))
    const startVal = this.overlayNativeOpacity
    if (durationMs <= 0 || Math.abs(clampedTarget - startVal) < 0.001) {
      this.setOverlayOpacity(clampedTarget)
      onComplete?.()
      return
    }
    const startTime = Date.now()
    const easing = clampedTarget > startVal
      ? (t: number) => 1 - Math.pow(1 - t, 3) // ease-out on enter
      : (t: number) => t * t * (3 - 2 * t) // smoothstep ease-in-out on exit

    this.overlayOpacityTimer = setInterval(() => {
      if (!this.overlayWindow || this.overlayWindow.isDestroyed()) {
        this.cancelOverlayOpacityAnimation()
        return
      }
      const raw = Math.min(1, (Date.now() - startTime) / durationMs)
      const val = startVal + (clampedTarget - startVal) * easing(raw)
      this.overlayNativeOpacity = val
      this.overlayWindow.setOpacity(val)
      if (raw >= 1) {
        this.cancelOverlayOpacityAnimation()
        onComplete?.()
      }
    }, 16)
  }

  showOverlayOnCursorDisplay(focusOverlay = true): void {
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return
    const cursor = screen.getCursorScreenPoint()
    const display = screen.getDisplayNearestPoint(cursor)
    // Only call setBounds when switching monitors — avoids costly DWM swapchain reallocation on every open!
    if (this.lastOverlayDisplayId !== display.id) {
      this.lastOverlayDisplayId = display.id
      this.overlayWindow.setBounds(display.bounds, false)
    }
    // Re-enable pointer hit-testing and set focusability (non-focusable in hold-Alt mode so games keep focus)
    this.overlayWindow.setIgnoreMouseEvents(false)
    this.overlayWindow.setFocusable(focusOverlay)
    this.overlayWindow.setAlwaysOnTop(true, 'screen-saver')
    if (focusOverlay) {
      if (!this.overlayWindow.isVisible()) {
        this.overlayWindow.show()
      }
      this.overlayWindow.focus()
    } else if (!this.overlayWindow.isVisible()) {
      this.overlayWindow.showInactive()
    }
  }

  focusOverlayForInteraction(): void {
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return
    this.overlayWindow.setFocusable(true)
    this.overlayWindow.focus()
  }

  hasVisibleUiWindow(): boolean {
    return Boolean(
      (this.overlayWindow && !this.overlayWindow.isDestroyed() && this.overlayWindow.isVisible()) ||
        (this.settingsWindow && !this.settingsWindow.isDestroyed() && this.settingsWindow.isVisible()) ||
        (this.miniWindow && !this.miniWindow.isDestroyed() && this.miniWindow.isVisible()) ||
        (this.edgeWindow && !this.edgeWindow.isDestroyed() && this.edgeWindow.isVisible())
    )
  }

  sendToOverlay(channel: string, payload: unknown): void {
    if (this.overlayWindow && !this.overlayWindow.isDestroyed()) {
      this.overlayWindow.webContents.send(channel, payload)
    }
  }

  hideOverlay(): void {
    this.cancelOverlayOpacityAnimation()
    if (!this.overlayWindow || this.overlayWindow.isDestroyed()) return
    if (this.overlayWindow.isVisible()) {
      this.overlayWindow.hide()
    }
    this.overlayWindow.setIgnoreMouseEvents(false)
  }

  syncMiniVisibility(settings: AppSettings, gtaActive: boolean): void {
    if (!this.miniWindow || this.miniWindow.isDestroyed()) return
    if (!this.edgeWindow || this.edgeWindow.isDestroyed()) return

    if (!settings.miniPlayerEnabled || !gtaActive) {
      if (this.miniWindow.isVisible()) this.miniWindow.hide()
      if (this.edgeWindow.isVisible()) this.edgeWindow.hide()
      return
    }

    this.miniWindow.setOpacity(Math.min(1, Math.max(0.2, settings.miniPlayerOpacity)))
    if (settings.miniPlayerDocked) {
      if (this.miniWindow.isVisible()) this.miniWindow.hide()
      this.positionEdgeWindow(settings.miniPlayerEdge)
      if (!this.edgeWindow.isVisible()) this.edgeWindow.showInactive()
    } else {
      if (this.edgeWindow.isVisible()) this.edgeWindow.hide()
      if (!this.miniWindow.isVisible()) this.miniWindow.showInactive()
    }
  }

  positionEdgeWindow(edge: 'left' | 'right', preferredY?: number): void {
    if (!this.edgeWindow || this.edgeWindow.isDestroyed()) return
    const refBounds =
      this.miniWindow && !this.miniWindow.isDestroyed()
        ? this.miniWindow.getBounds()
        : screen.getPrimaryDisplay().workArea
    const display = screen.getDisplayMatching(refBounds)
    const area = display.workArea
    const x = edge === 'left' ? area.x : area.x + area.width - 37
    const y = Math.min(
      area.y + area.height - 70,
      Math.max(area.y + 40, preferredY ?? Math.round(area.y + area.height * 0.42))
    )
    this.edgeWindow.setBounds({ x, y, width: 37, height: 58 }, false)
  }

  startMiniDrag(): void {
    if (!this.miniWindow || this.miniWindow.isDestroyed()) return
    const b = this.miniWindow.getBounds()
    this.miniOriginStart = { x: b.x, y: b.y }
  }

  moveMiniDrag(dx: number, dy: number): void {
    if (!this.miniWindow || this.miniWindow.isDestroyed() || !this.miniOriginStart) return
    this.miniWindow.setPosition(
      Math.round(this.miniOriginStart.x + dx),
      Math.round(this.miniOriginStart.y + dy),
      false
    )
  }

  finishMiniDrag(): 'left' | 'right' | null {
    this.miniOriginStart = null
    if (!this.miniWindow || this.miniWindow.isDestroyed()) return null
    const b = this.miniWindow.getBounds()
    const display = screen.getDisplayMatching(b)
    const area = display.workArea
    if (b.x <= area.x + 18) return 'left'
    if (b.x + b.width >= area.x + area.width - 18) return 'right'
    return null
  }

  openSettings(): void {
    if (this.settingsWindow && !this.settingsWindow.isDestroyed()) {
      if (this.settingsWindow.isMinimized()) this.settingsWindow.restore()
      this.settingsWindow.show()
      this.settingsWindow.focus()
      return
    }

    const iconPath = resolveResourcePath('icon.ico')
    const win = new BrowserWindow({
      width: 980,
      height: 700,
      minWidth: 800,
      minHeight: 580,
      title: 'Radio DIAL VI — 控制中心',
      icon: fs.existsSync(iconPath) ? iconPath : undefined,
      backgroundColor: '#101118',
      autoHideMenuBar: true,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    })

    loadRendererRoute(win, 'settings')
    win.on('close', (e) => {
      if (!this.quitting) {
        e.preventDefault()
        win.hide()
      }
    })
    win.on('closed', () => {
      this.settingsWindow = null
    })
    this.settingsWindow = win
  }

  broadcast(channel: string, payload: unknown): void {
    for (const win of [this.overlayWindow, this.miniWindow, this.edgeWindow, this.settingsWindow]) {
      if (win && !win.isDestroyed()) {
        win.webContents.send(channel, payload)
      }
    }
  }

  sendToAudioHost(channel: string, payload: unknown): void {
    if (this.miniWindow && !this.miniWindow.isDestroyed()) {
      this.miniWindow.webContents.send(channel, payload)
    }
  }
}
