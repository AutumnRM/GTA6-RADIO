import fs from 'fs'
import path from 'path'
import { app } from 'electron'
import { DEFAULT_SETTINGS } from '../shared/defaults'
import type { AppSettings } from '../shared/types'

export class SettingsStore {
  private filePath: string
  private settings: AppSettings

  constructor() {
    const dir = app.getPath('userData')
    fs.mkdirSync(dir, { recursive: true })
    this.filePath = path.join(dir, 'settings.json')
    this.settings = this.load()
  }

  private load(): AppSettings {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf-8'))
        return {
          ...DEFAULT_SETTINGS,
          ...raw,
          shortcut: {
            ...DEFAULT_SETTINGS.shortcut,
            ...(raw.shortcut ?? {})
          },
          favorites: Array.isArray(raw.favorites) ? raw.favorites : DEFAULT_SETTINGS.favorites,
          hiddenStations: Array.isArray(raw.hiddenStations) ? raw.hiddenStations : [],
          quickApps: Array.isArray(raw.quickApps) ? raw.quickApps : [],
          appleMusicPlaylists: Array.isArray(raw.appleMusicPlaylists)
            ? raw.appleMusicPlaylists
            : []
        }
      }
    } catch {
      // fall back to defaults
    }
    return { ...DEFAULT_SETTINGS }
  }

  get(): AppSettings {
    return this.settings
  }

  update(patch: Partial<AppSettings>): AppSettings {
    this.settings = {
      ...this.settings,
      ...patch,
      shortcut: patch.shortcut
        ? { ...this.settings.shortcut, ...patch.shortcut }
        : this.settings.shortcut
    }
    this.save()
    return this.settings
  }

  private save(): void {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.settings, null, 2), 'utf-8')
    } catch (err) {
      console.error('[store] Failed to save settings:', err)
    }
  }
}
