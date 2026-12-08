import { EventEmitter } from 'events'
import { spawn, ChildProcess } from 'child_process'
import fs from 'fs'
import path from 'path'
import readline from 'readline'
import { app } from 'electron'
import type {
  AppleMusicState,
  HotkeyBinding,
  VehicleControlId,
  VehicleControlRuntimeState,
  VehicleHUDTelemetry
} from '../shared/types'

function resolveNativeBin(exeName: string): string {
  const candidates = [
    app.isPackaged
      ? path.join(process.resourcesPath, 'app.asar.unpacked', 'native', 'bin', exeName)
      : '',
    path.resolve(__dirname, '../../native/bin', exeName),
    path.resolve(process.cwd(), 'native/bin', exeName)
  ].filter(Boolean)

  for (const c of candidates) {
    if (fs.existsSync(c)) return c
  }
  return candidates[0]
}

export class NativeBridge extends EventEmitter {
  private hotkeyProc: ChildProcess | null = null
  private bridgeProc: ChildProcess | null = null
  private pendingReplies = new Map<string, (reply: Record<string, unknown>) => void>()
  private reqSeq = 1
  private shuttingDown = false
  private lastHotkeyConfig: { enabled: boolean; shortcut: HotkeyBinding; toggleMode: boolean } | null = null

  start(): void {
    this.startHotkeyHelper()
    this.startWindowsBridge()
  }

  stop(): void {
    this.shuttingDown = true
    try {
      this.hotkeyProc?.stdin?.write(JSON.stringify({ cmd: 'quit' }) + '\n')
      this.hotkeyProc?.kill()
    } catch {
      // ignore
    }
    try {
      this.bridgeProc?.stdin?.write(JSON.stringify({ cmd: 'quit' }) + '\n')
      this.bridgeProc?.kill()
    } catch {
      // ignore
    }
    this.hotkeyProc = null
    this.bridgeProc = null
  }

  configureHotkey(enabled: boolean, shortcut: HotkeyBinding, toggleMode = false): void {
    this.lastHotkeyConfig = { enabled, shortcut, toggleMode }
    this.writeHotkey({
      cmd: 'config',
      enabled,
      alt: shortcut.alt,
      ctrl: shortcut.ctrl,
      shift: shortcut.shift,
      win: shortcut.win,
      vk: shortcut.vk,
      toggleMode
    })
  }

  resetHotkeyLatch(): void {
    this.writeHotkey({ cmd: 'reset' })
  }

  lockHotkeyOpen(): void {
    this.writeHotkey({ cmd: 'lock_open' })
  }

  private writeHotkey(payload: Record<string, unknown>): void {
    try {
      if (this.hotkeyProc?.stdin?.writable) {
        this.hotkeyProc.stdin.write(JSON.stringify(payload) + '\n')
      }
    } catch {
      // ignore
    }
  }

  private startHotkeyHelper(): void {
    const exe = resolveNativeBin('hotkey-helper.exe')
    if (!fs.existsSync(exe)) {
      console.warn('[native] hotkey-helper.exe not found at', exe)
      return
    }
    const proc = spawn(exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    this.hotkeyProc = proc

    if (proc.stdout) {
      const rl = readline.createInterface({ input: proc.stdout })
      rl.on('line', (line) => {
        try {
          const msg = JSON.parse(line)
          if (msg.type === 'ready' && this.lastHotkeyConfig) {
            this.configureHotkey(
              this.lastHotkeyConfig.enabled,
              this.lastHotkeyConfig.shortcut,
              this.lastHotkeyConfig.toggleMode
            )
          } else if (msg.type === 'hotkey_down') {
            this.emit('hotkey_down')
          } else if (msg.type === 'hotkey_up') {
            this.emit('hotkey_up')
          } else if (msg.type === 'nav' && typeof msg.action === 'string') {
            this.emit('nav', msg.action)
          }
        } catch {
          // ignore malformed lines
        }
      })
    }

    proc.on('exit', () => {
      if (!this.shuttingDown) {
        setTimeout(() => this.startHotkeyHelper(), 1500)
      }
    })
  }

  private startWindowsBridge(): void {
    const exe = resolveNativeBin('windows-bridge.exe')
    if (!fs.existsSync(exe)) {
      console.warn('[native] windows-bridge.exe not found at', exe)
      return
    }
    const proc = spawn(exe, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    this.bridgeProc = proc

    if (proc.stdout) {
      const rl = readline.createInterface({ input: proc.stdout })
      rl.on('line', (line) => {
        try {
          const msg = JSON.parse(line)
          if (msg.type === 'apple_state' && msg.data) {
            this.emit('apple_state', msg.data as Partial<AppleMusicState>)
          } else if (msg.type === 'telemetry' && msg.data) {
            this.emit(
              'telemetry',
              msg.data as Partial<VehicleHUDTelemetry> & { volumeChanged?: boolean }
            )
          } else if (msg.type === 'vehicle_states' && msg.data) {
            this.emit(
              'vehicle_states',
              msg.data as Record<VehicleControlId, VehicleControlRuntimeState>
            )
          } else if (msg.type === 'reply' && msg.reqId) {
            const resolver = this.pendingReplies.get(String(msg.reqId))
            if (resolver) {
              this.pendingReplies.delete(String(msg.reqId))
              resolver(msg)
            }
          }
        } catch {
          // ignore malformed json
        }
      })
    }

    proc.on('exit', () => {
      if (!this.shuttingDown) {
        setTimeout(() => this.startWindowsBridge(), 2000)
      }
    })
  }

  private sendBridgeRequest(
    payload: Record<string, unknown>,
    timeoutMs = 5000
  ): Promise<Record<string, unknown>> {
    return new Promise((resolve) => {
      if (!this.bridgeProc?.stdin?.writable) {
        resolve({ ok: false })
        return
      }
      const reqId = String(this.reqSeq++)
      const timer = setTimeout(() => {
        this.pendingReplies.delete(reqId)
        resolve({ ok: false, timeout: true })
      }, timeoutMs)

      this.pendingReplies.set(reqId, (reply) => {
        clearTimeout(timer)
        resolve(reply)
      })

      try {
        this.bridgeProc.stdin.write(JSON.stringify({ ...payload, reqId }) + '\n')
      } catch {
        clearTimeout(timer)
        this.pendingReplies.delete(reqId)
        resolve({ ok: false })
      }
    })
  }

  async sendAppleCommand(action: 'play' | 'pause' | 'toggle' | 'next' | 'previous'): Promise<boolean> {
    const res = await this.sendBridgeRequest({ cmd: 'apple_cmd', action })
    return Boolean(res.ok)
  }

  async openApplePlaylist(deepLink: string): Promise<boolean> {
    const res = await this.sendBridgeRequest({ cmd: 'apple_open_playlist', deepLink })
    return Boolean(res.ok)
  }

  async triggerVehicleAction(id: VehicleControlId): Promise<boolean> {
    const res = await this.sendBridgeRequest({ cmd: 'vehicle_action', id })
    return Boolean(res.ok)
  }

  async extractExeIcon(exePath: string): Promise<string> {
    const res = await this.sendBridgeRequest({ cmd: 'extract_icon', exePath })
    return typeof res.iconDataUrl === 'string' ? res.iconDataUrl : ''
  }

  async launchQuickApp(exePath: string, args = ''): Promise<boolean> {
    const res = await this.sendBridgeRequest({ cmd: 'launch_app', exePath, args })
    return Boolean(res.ok)
  }

  async captureBackdrop(bounds: {
    x: number
    y: number
    width: number
    height: number
  }): Promise<string> {
    const res = await this.sendBridgeRequest(
      {
        cmd: 'capture_backdrop',
        x: Math.round(bounds.x),
        y: Math.round(bounds.y),
        width: Math.round(bounds.width),
        height: Math.round(bounds.height)
      },
      1200
    )
    return typeof res.dataUrl === 'string' ? res.dataUrl : ''
  }

  async setWindowAcrylic(hwnd: number, enabled: boolean, tint = 0x4410121a): Promise<boolean> {
    const res = await this.sendBridgeRequest({ cmd: 'set_acrylic', hwnd, enabled, tint }, 1200)
    return Boolean(res.ok)
  }

  async setAudioOutput(deviceId = ''): Promise<boolean> {
    const res = await this.sendBridgeRequest({ cmd: 'set_audio_output', deviceId }, 2000)
    return Boolean(res.ok)
  }
}
