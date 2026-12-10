import React, { useEffect, useState } from 'react'
import {
  AppWindow,
  Car,
  Eye,
  EyeOff,
  FolderOpen,
  ImagePlus,
  Keyboard,
  Music2,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Sliders,
  Square,
  Star,
  Trash2,
  X
} from 'lucide-react'
import { extractBilibiliBvid } from '../../shared/bilibiliCatalog'
import type {
  AppSettings,
  HotkeyBinding,
  OverlayStateSnapshot,
  OwnershipDisplayMode
} from '../../shared/types'
import { resolveVehicleIdentity } from '../../shared/vehicleIdentity'
import { StationLogo } from './StationLogo'

type SettingsTab = 'general' | 'vehicle' | 'radio' | 'appleMusic'

function keyEventToBinding(e: React.KeyboardEvent): HotkeyBinding | null {
  const ignore = ['Control', 'Alt', 'Shift', 'Meta']
  if (ignore.includes(e.key)) return null
  const vk = e.keyCode
  if (!vk) return null
  const parts: string[] = []
  if (e.ctrlKey) parts.push('Ctrl')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey) parts.push('Shift')
  if (e.metaKey) parts.push('Win')
  const keyLabel = e.key.length === 1 ? e.key.toUpperCase() : e.key
  parts.push(keyLabel)
  return {
    alt: e.altKey,
    ctrl: e.ctrlKey,
    shift: e.shiftKey,
    win: e.metaKey,
    vk,
    label: parts.join(' + ')
  }
}

export const SettingsApp: React.FC = () => {
  const [snapshot, setSnapshot] = useState<OverlayStateSnapshot | null>(null)
  const [tab, setTab] = useState<SettingsTab>('general')
  const [recordingHotkey, setRecordingHotkey] = useState(false)
  const [playlistUrl, setPlaylistUrl] = useState('')
  const [playlistNameOverride, setPlaylistNameOverride] = useState('')
  const [addingPlaylist, setAddingPlaylist] = useState(false)
  const [playlistError, setPlaylistError] = useState('')
  const [stationSearch, setStationSearch] = useState('')
  const [customBvidInput, setCustomBvidInput] = useState('')
  const [customNameInput, setCustomNameInput] = useState('')
  const [customPickedLogo, setCustomPickedLogo] = useState<{
    logoFilename: string
    previewUrl: string
  } | null>(null)
  const [addingCustomStation, setAddingCustomStation] = useState(false)
  const [customStationError, setCustomStationError] = useState('')

  useEffect(() => {
    window.viRadio.getState().then((s) => setSnapshot(s))
    const unsubState = window.viRadio.onState((next) =>
      setSnapshot((prev) => (prev ? { ...prev, ...next } : null))
    )
    const unsubCatalog = window.viRadio.onCatalog((stations) =>
      setSnapshot((prev) => (prev ? { ...prev, stations } : prev))
    )
    return () => {
      unsubState()
      unsubCatalog()
    }
  }, [])

  if (!snapshot) return null
  const s = snapshot.settings

  const patch = (next: Partial<AppSettings>) => {
    void window.viRadio.updateSettings(next)
  }

  const hiddenSet = new Set(s.hiddenStations ?? [])
  const visibleStationCount = snapshot.stations.filter((st) => !hiddenSet.has(st.id)).length

  const toggleStationVisible = (stationId: string) => {
    const cur = s.hiddenStations ?? []
    const next = cur.includes(stationId)
      ? cur.filter((id) => id !== stationId)
      : [...cur, stationId]
    patch({ hiddenStations: next })
  }

  const activeGtaId = snapshot.playback.kind === 'gtaRadio' ? snapshot.playback.stationId : null
  const activeGtaStation = activeGtaId
    ? snapshot.stations.find((st) => st.id === activeGtaId) ?? null
    : null
  const isPlayingNow =
    (snapshot.playback.kind === 'gtaRadio' && snapshot.playback.status === 'playing') ||
    (snapshot.playback.kind === 'appleMusic' && snapshot.appleMusic.playing)

  const handleAddPlaylist = async () => {
    setPlaylistError('')
    const trimmed = playlistUrl.trim()
    if (!trimmed) return
    setAddingPlaylist(true)
    try {
      const resolved = await window.viRadio.resolveAppleMusicPlaylist(trimmed)
      if (!resolved) {
        setPlaylistError('请输入有效的 Apple Music 歌单/专辑/电台链接（music.apple.com 或 music://）')
      } else {
        const finalItem = {
          ...resolved,
          name: playlistNameOverride.trim() || resolved.name
        }
        patch({ appleMusicPlaylists: [...s.appleMusicPlaylists, finalItem] })
        setPlaylistUrl('')
        setPlaylistNameOverride('')
      }
    } finally {
      setAddingPlaylist(false)
    }
  }

  const handleAddQuickApp = async () => {
    const picked = await window.viRadio.pickExecutable()
    if (!picked) return
    patch({ quickApps: [...s.quickApps, picked] })
  }

  const handlePickCustomLogo = async () => {
    const picked = await window.viRadio.pickStationImage()
    if (picked) setCustomPickedLogo(picked)
  }

  const handleAddCustomStation = async () => {
    setCustomStationError('')
    const bvid = extractBilibiliBvid(customBvidInput)
    if (!bvid) {
      setCustomStationError('请输入有效的 B 站 BV 号或视频链接（例如 BV1EtyRzUEEy）')
      return
    }
    setAddingCustomStation(true)
    try {
      let name = customNameInput.trim()
      if (!name) {
        const meta = await window.viRadio.resolveBilibiliMeta(bvid)
        name = meta?.title || bvid
      }
      const nextItem = {
        id: `custom-${Date.now()}`,
        name,
        bilibiliBvid: bvid,
        logoFilename: customPickedLogo?.logoFilename
      }
      patch({ customStations: [...(s.customStations ?? []), nextItem] })
      setCustomBvidInput('')
      setCustomNameInput('')
      setCustomPickedLogo(null)
    } finally {
      setAddingCustomStation(false)
    }
  }

  const handleChangeCustomLogo = async (stationId: string) => {
    const picked = await window.viRadio.pickStationImage()
    if (!picked) return
    const list = s.customStations ?? []
    patch({
      customStations: list.map((item) =>
        item.id === stationId ? { ...item, logoFilename: picked.logoFilename } : item
      )
    })
  }

  const handleDeleteCustomStation = (stationId: string) => {
    patch({
      customStations: (s.customStations ?? []).filter((item) => item.id !== stationId),
      favorites: s.favorites.filter((id) => id !== stationId),
      hiddenStations: (s.hiddenStations ?? []).filter((id) => id !== stationId)
    })
  }

  const cardStyle: React.CSSProperties = {
    background: '#181a24',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14
  }

  const inputStyle: React.CSSProperties = {
    background: '#10121a',
    border: '1px solid rgba(255,255,255,0.14)',
    borderRadius: 8,
    padding: '8px 12px',
    color: '#ffffff',
    fontSize: 13,
    outline: 'none'
  }

  const primaryBtn: React.CSSProperties = {
    background: '#8CFAE2',
    color: '#0e1116',
    border: 'none',
    borderRadius: 8,
    padding: '8px 14px',
    fontWeight: 700,
    fontSize: 13,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6
  }

  const ghostBtn: React.CSSProperties = {
    background: 'rgba(255,255,255,0.08)',
    color: '#ffffff',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: 8,
    padding: '7px 12px',
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6
  }

  return (
    <div className="settings-shell">
      {/* Left sidebar */}
      <aside
        style={{
          width: 224,
          background: '#13141d',
          borderRight: '1px solid rgba(255,255,255,0.08)',
          padding: '20px 14px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between'
        }}
      >
        <div>
          <div style={{ padding: '0 8px 18px' }}>
            <div
              style={{
                fontFamily: 'var(--vi-font-cond)',
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: '0.04em',
                color: '#8CFAE2'
              }}
            >
              RADIO DIAL VI
            </div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 2 }}>
              Windows GTA6 HUD Edition
            </div>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {(
              [
                ['general', 'HUD 与快捷键', <Sliders size={16} key="i" />],
                ['vehicle', 'Vehicle 控车与应用', <Car size={16} key="i" />],
                ['radio', `电台 (${visibleStationCount}/${snapshot.stations.length})`, <Radio size={16} key="i" />],
                ['appleMusic', 'Apple Music 歌单', <Music2 size={16} key="i" />]
              ] as Array<[SettingsTab, string, React.ReactNode]>
            ).map(([id, label, icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 9,
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontSize: 13.5,
                  fontWeight: 600,
                  background: tab === id ? 'rgba(140, 250, 226, 0.14)' : 'transparent',
                  color: tab === id ? '#8CFAE2' : 'rgba(255,255,255,0.78)'
                }}
              >
                {icon}
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Compact Now Playing status bar */}
          <div
            style={{
              background: '#181a24',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 10,
              padding: '10px 11px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#8CFAE2', letterSpacing: '0.06em' }}>
                  {snapshot.playback.kind === 'gtaRadio'
                    ? isPlayingNow
                      ? '● 正在播放电台'
                      : '● 电台已暂停'
                    : snapshot.playback.kind === 'appleMusic'
                      ? '● APPLE MUSIC'
                      : '○ 未在播放'}
                </div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    marginTop: 2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {activeGtaStation
                    ? activeGtaStation.name
                    : snapshot.playback.kind === 'appleMusic'
                      ? snapshot.appleMusic.title || 'Apple Music'
                      : '按 Alt + Q 选台'}
                </div>
              </div>
              {snapshot.playback.kind !== 'off' && (
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button
                    type="button"
                    style={{ ...ghostBtn, padding: 6 }}
                    title="播放 / 暂停"
                    onClick={() => {
                      if (snapshot.playback.kind === 'gtaRadio') {
                        void window.viRadio.toggleGTARadioPause()
                      } else {
                        void window.viRadio.appleMusicCommand('toggle')
                      }
                    }}
                  >
                    {isPlayingNow ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                  <button
                    type="button"
                    style={{ ...ghostBtn, padding: 6, color: '#F16B6B' }}
                    title="关闭电台"
                    onClick={() => void window.viRadio.turnOff()}
                  >
                    <Square size={12} fill="#F16B6B" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            style={{ ...primaryBtn, width: '100%', justifyContent: 'center' }}
            onClick={() => void window.viRadio.openOverlay()}
          >
            <Play size={14} fill="#0e1116" />
            预览 GTA6 HUD ({s.shortcut.label})
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="vi-scroll" style={{ flex: 1, padding: '24px 28px', overflowY: 'auto' }}>
        {tab === 'general' && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 16 }}>HUD 外观与全局快捷键</h2>

            <div style={cardStyle}>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
                设备信息面板（第一页 Device Information）
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12, marginBottom: 14 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                  <span style={{ color: 'rgba(255,255,255,0.65)' }}>品牌副标题</span>
                  <input
                    style={inputStyle}
                    value={s.deviceBrand}
                    onChange={(e) => patch({ deviceBrand: e.target.value })}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                  <span style={{ color: 'rgba(255,255,255,0.65)' }}>设备型号主标题</span>
                  <input
                    style={inputStyle}
                    value={s.deviceModel}
                    onChange={(e) => patch({ deviceModel: e.target.value })}
                  />
                </label>
              </div>

              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)', marginBottom: 6 }}>
                  背景品牌底纹 Logo
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(
                    [
                      ['rog', 'ROG 败家之眼'],
                      ['asus', 'ASUS'],
                      ['apple', 'Apple'],
                      ['pc', '通用芯片']
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      style={(s.brandLogo || 'rog') === id ? primaryBtn : ghostBtn}
                      onClick={() => patch({ brandLogo: id })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)', marginBottom: 6 }}>
                  Ownership 归属状态
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                  {(
                    [
                      ['registered', 'REGISTERED'],
                      ['registeredTo', 'REGISTERED TO ...'],
                      ['stolen', 'STOLEN'],
                      ['unknown', 'UNKNOWN'],
                      ['rented', 'RENTED'],
                      ['custom', '自定义文案']
                    ] as const
                  ).map(([preset, label]) => (
                    <button
                      key={preset}
                      type="button"
                      style={(s.ownershipPreset || 'registered') === preset ? primaryBtn : ghostBtn}
                      onClick={() => patch({ ownershipPreset: preset })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {(s.ownershipPreset === 'registeredTo' || s.ownershipPreset === 'custom') && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {s.ownershipPreset === 'registeredTo' && (
                      <div>
                        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)', marginBottom: 6 }}>
                          机主名显示模式
                        </div>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {(
                            [
                              ['ownership', '归属权处显示（REGISTERED TO ...）'],
                              ['devicePrefix', "设备名前缀（xxx's 设备名 · 归属权显示 REGISTERED）"]
                            ] as Array<[OwnershipDisplayMode, string]>
                          ).map(([mode, label]) => (
                            <button
                              key={mode}
                              type="button"
                              style={(s.ownershipDisplayMode || 'ownership') === mode ? primaryBtn : ghostBtn}
                              onClick={() => patch({ ownershipDisplayMode: mode })}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <input
                      style={{ ...inputStyle, width: '100%' }}
                      placeholder={
                        s.ownershipPreset === 'registeredTo'
                          ? (s.ownershipDisplayMode || 'ownership') === 'devicePrefix'
                            ? `输入机主名，例如 Alan（设备名将显示 Alan's ${s.deviceModel || '设备名'}，归属权显示 REGISTERED）`
                            : '输入机主名，例如 Alan（将显示 REGISTERED TO ALAN）'
                          : '输入自定义 Ownership 显示文案'
                      }
                      value={s.ownershipText || ''}
                      onChange={(e) => patch({ ownershipText: e.target.value })}
                    />
                    {s.ownershipPreset === 'registeredTo' && (() => {
                      const preview = resolveVehicleIdentity(s)
                      return (
                        <div
                          style={{
                            fontSize: 12,
                            color: 'rgba(255,255,255,0.62)',
                            padding: '8px 10px',
                            borderRadius: 6,
                            background: 'rgba(255,255,255,0.04)',
                            border: '1px solid rgba(255,255,255,0.08)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 12,
                            flexWrap: 'wrap'
                          }}
                        >
                          <span>
                            设备标题：<strong style={{ color: '#fff' }}>{preview.model || '—'}</strong>
                          </span>
                          <span>
                            Ownership：<strong style={{ color: '#8CFAE2' }}>{preview.ownership}</strong>
                          </span>
                        </div>
                      )
                    })()}
                  </div>
                )}
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>全局唤出快捷键</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  style={recordingHotkey ? primaryBtn : ghostBtn}
                  onClick={() => setRecordingHotkey(true)}
                  onKeyDown={(e) => {
                    if (!recordingHotkey) return
                    e.preventDefault()
                    const binding = keyEventToBinding(e)
                    if (binding) {
                      patch({ shortcut: binding })
                      setRecordingHotkey(false)
                    }
                  }}
                >
                  <Keyboard size={15} />
                  {recordingHotkey ? '请按下新的组合键...' : s.shortcut.label}
                </button>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={s.toggleMode}
                    onChange={(e) => patch({ toggleMode: e.target.checked })}
                  />
                  按键切换模式（关闭则为默认：按 Alt+Q 后长按 Alt 期间用 ←/→/↑/↓/Space 操作，松开 Alt 即关闭）
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={s.confirmMode}
                    onChange={(e) => patch({ confirmMode: e.target.checked })}
                  />
                  确认模式（按 Enter 或点击才切台播放）
                </label>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>背景模糊模式、音效与迷你播放器</div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                {(
                  [
                    ['gaussian', 'GTA6 柔焦高斯模糊（推荐，还原实机）'],
                    ['acrylic', 'Windows 实时毛玻璃（Acrylic）'],
                    ['off', '纯半透明遮罩']
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    style={s.blurMode === mode ? primaryBtn : ghostBtn}
                    onClick={() => patch({ blurMode: mode })}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  <span>背景模糊强度：{Math.round(s.blurStrength * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={s.blurStrength}
                    onChange={(e) => patch({ blurStrength: Number(e.target.value) })}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  <span>边缘色散强度：{Math.round((s.chromaticAberration ?? 0.65) * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={s.chromaticAberration ?? 0.65}
                    onChange={(e) => patch({ chromaticAberration: Number(e.target.value) })}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  <span>背景压暗程度：{Math.round(s.darkness * 100)}%</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={s.darkness}
                    onChange={(e) => patch({ darkness: Number(e.target.value) })}
                  />
                </label>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={s.miniPlayerEnabled}
                    onChange={(e) => patch({ miniPlayerEnabled: e.target.checked })}
                  />
                  启用角落 16:9 迷你播放器（关闭时纯后台静默播放；拖至屏幕左右边缘可收起为频谱把手）
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={s.selectionSoundEnabled}
                    onChange={(e) => patch({ selectionSoundEnabled: e.target.checked })}
                  />
                  启用 GTA VI 切台提示音
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(s.launchToTray)}
                    onChange={(e) => patch({ launchToTray: e.target.checked })}
                  />
                  启动时直接最小化到系统托盘（不自动打开本控制中心窗口；关闭窗口默认缩入托盘）
                </label>
              </div>
            </div>
          </div>
        )}

        {tab === 'vehicle' && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
              Vehicle 档位 — 设备控车与应用快速开关
            </h2>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', marginBottom: 16 }}>
              上档 VEHICLE 内置 5 项 Windows 控车动作（亮度、夜间模式、防休眠、锁屏、切换音频输出），并支持添加任意常用应用，在 HUD 中一键快速拉起或切换。
            </p>

            <div style={cardStyle}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 12
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 700 }}>自定义应用快速开关</span>
                <button type="button" style={primaryBtn} onClick={() => void handleAddQuickApp()}>
                  <Plus size={15} />
                  添加 Windows 应用 (.exe)
                </button>
              </div>

              {s.quickApps.length === 0 ? (
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', padding: '16px 0' }}>
                  尚未添加自定义应用。点击上方按钮选择常用软件（如 Steam、Discord、浏览器、Spotify 等），即可出现在 VEHICLE 轮盘末尾。
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {s.quickApps.map((app) => (
                    <div
                      key={app.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 12px',
                        borderRadius: 9,
                        background: '#10121a',
                        border: '1px solid rgba(255,255,255,0.08)'
                      }}
                    >
                      {app.iconDataUrl ? (
                        <img src={app.iconDataUrl} alt="" style={{ width: 28, height: 28 }} />
                      ) : (
                        <AppWindow size={24} color="#8CFAE2" />
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <input
                          style={{
                            ...inputStyle,
                            padding: '4px 8px',
                            width: 220,
                            fontWeight: 600
                          }}
                          value={app.name}
                          onChange={(e) =>
                            patch({
                              quickApps: s.quickApps.map((a) =>
                                a.id === app.id ? { ...a, name: e.target.value } : a
                              )
                            })
                          }
                        />
                        <div
                          style={{
                            fontSize: 11,
                            color: 'rgba(255,255,255,0.45)',
                            marginTop: 4,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {app.exePath}
                        </div>
                      </div>
                      <button
                        type="button"
                        style={ghostBtn}
                        onClick={() => void window.viRadio.launchQuickApp(app.id)}
                      >
                        测试
                      </button>
                      <button
                        type="button"
                        style={{ ...ghostBtn, color: '#F16B6B' }}
                        onClick={() =>
                          patch({ quickApps: s.quickApps.filter((a) => a.id !== app.id) })
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'radio' && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
              电台音源与目录（{snapshot.stations.length} 台）
            </h2>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', marginBottom: 14 }}>
              默认使用 Bilibili DASH 纯音频流直连播放（完整 DJ 解说广播版，免代理、秒切台、与节目单时间轴 1:1 同步），亦可在下方切换回 YouTube 原版源或开关 GTA5 经典电台。
            </p>

            <div style={cardStyle}>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>GTA6 电台音源选择</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                {(
                  [
                    ['bilibili', 'Bilibili DASH 纯音频直连（推荐 · 带 DJ 解说）'],
                    ['youtube', 'YouTube 原版源（备用）']
                  ] as const
                ).map(([src, label]) => (
                  <button
                    key={src}
                    type="button"
                    style={s.radioSource === src ? primaryBtn : ghostBtn}
                    onClick={() => patch({ radioSource: src })}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 14 }}>
                <input
                  type="checkbox"
                  checked={s.includeGTA5Classics}
                  onChange={(e) => patch({ includeGTA5Classics: e.target.checked })}
                />
                <span>
                  <strong>开启 GTA5 经典电台</strong>（明镜公园 Radio Mirror Park / 无止境流行乐 Non-Stop-Pop FM / 西海岸经典 West Coast Classics · 仅 B站完整 DJ 源）
                </span>
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.72)' }}>自定义台标目录（可选）：</span>
                <input
                  style={{ ...inputStyle, flex: 1 }}
                  value={s.customLogoDir}
                  placeholder="默认使用内置原版台标"
                  onChange={(e) => patch({ customLogoDir: e.target.value })}
                />
                <button
                  type="button"
                  style={ghostBtn}
                  onClick={async () => {
                    const dir = await window.viRadio.pickLogoDirectory()
                    if (dir) patch({ customLogoDir: dir })
                  }}
                >
                  <FolderOpen size={14} />
                  浏览
                </button>
              </div>
            </div>

            {/* Add Custom Bilibili Station card */}
            <div style={cardStyle}>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                添加自定义电台（B 站 BV 号 + 自定义电台图片）
              </div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.56)', marginBottom: 12 }}>
                粘贴任意 B 站 BV 号或视频链接并选择喜欢的台标图片，即可将自己的歌单/电台直接加入 HUD 轮盘。
              </div>
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => void handlePickCustomLogo()}
                    title="点击选择自定义电台封面图片（PNG / JPG / WebP / SVG）"
                    style={{
                      width: 86,
                      height: 86,
                      borderRadius: 10,
                      border: customPickedLogo
                        ? '1px solid rgba(140,250,226,0.55)'
                        : '1.5px dashed rgba(255,255,255,0.24)',
                      background: '#10121a',
                      color: 'rgba(255,255,255,0.72)',
                      cursor: 'pointer',
                      overflow: 'hidden',
                      padding: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4
                    }}
                  >
                    {customPickedLogo ? (
                      <img
                        src={customPickedLogo.previewUrl}
                        alt="自定义台标预览"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <>
                        <ImagePlus size={20} color="#8CFAE2" />
                        <span style={{ fontSize: 11, fontWeight: 600 }}>选择图片</span>
                      </>
                    )}
                  </button>
                  {customPickedLogo && (
                    <button
                      type="button"
                      title="清除所选图片"
                      onClick={() => setCustomPickedLogo(null)}
                      style={{
                        position: 'absolute',
                        top: -6,
                        right: -6,
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        border: '1px solid rgba(255,255,255,0.3)',
                        background: '#181a24',
                        color: '#fff',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0
                      }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <input
                    style={inputStyle}
                    placeholder="输入 B 站 BV 号或完整视频链接，例如 BV1EtyRzUEEy 或 https://www.bilibili.com/video/BV..."
                    value={customBvidInput}
                    onChange={(e) => {
                      setCustomBvidInput(e.target.value)
                      if (customStationError) setCustomStationError('')
                    }}
                  />
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <input
                      style={{ ...inputStyle, flex: 1, minWidth: 180 }}
                      placeholder="自定义电台名称（留空则自动获取 B 站视频标题）"
                      value={customNameInput}
                      onChange={(e) => setCustomNameInput(e.target.value)}
                    />
                    <button
                      type="button"
                      style={primaryBtn}
                      disabled={addingCustomStation}
                      onClick={() => void handleAddCustomStation()}
                    >
                      <Plus size={15} />
                      {addingCustomStation ? '获取中...' : '添加自定义电台'}
                    </button>
                  </div>
                  {customStationError && (
                    <div style={{ fontSize: 12, color: '#F16B6B' }}>{customStationError}</div>
                  )}
                </div>
              </div>
            </div>

            {/* Filter & bulk visibility actions */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                marginBottom: 12
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: '#181a24',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8,
                  padding: '6px 10px',
                  minWidth: 240,
                  flex: 1,
                  maxWidth: 340
                }}
              >
                <Search size={14} color="rgba(255,255,255,0.55)" />
                <input
                  value={stationSearch}
                  onChange={(e) => setStationSearch(e.target.value)}
                  placeholder="搜索电台名称..."
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#fff',
                    fontSize: 13
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.68)' }}>
                  HUD 显示：<strong style={{ color: '#8CFAE2' }}>{visibleStationCount}</strong> /{' '}
                  {snapshot.stations.length} 台
                </span>
                <button
                  type="button"
                  style={ghostBtn}
                  onClick={() => patch({ hiddenStations: [] })}
                >
                  全部显示
                </button>
                <button
                  type="button"
                  style={ghostBtn}
                  onClick={() => {
                    const favs = new Set(s.favorites)
                    const toHide = snapshot.stations
                      .filter((st) => !favs.has(st.id))
                      .map((st) => st.id)
                    patch({ hiddenStations: toHide })
                  }}
                >
                  仅显示收藏
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
                gap: 12
              }}
            >
              {snapshot.stations
                .filter((st) =>
                  stationSearch.trim()
                    ? st.name.toLowerCase().includes(stationSearch.trim().toLowerCase())
                    : true
                )
                .map((st) => {
                  const isFav = s.favorites.includes(st.id)
                  const isHidden = hiddenSet.has(st.id)
                  return (
                    <div
                      key={st.id}
                      style={{
                        position: 'relative',
                        background: '#181a24',
                        border: isHidden
                          ? '1px solid rgba(255,255,255,0.05)'
                          : isFav
                            ? '1px solid rgba(247,199,106,0.55)'
                            : '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 10,
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 8,
                        opacity: isHidden ? 0.52 : 1,
                        transition: 'opacity 160ms ease, border-color 160ms ease'
                      }}
                    >
                      {st.era === 'gta5' && (
                        <span
                          style={{
                            position: 'absolute',
                            top: 8,
                            left: 8,
                            padding: '1px 6px',
                            borderRadius: 4,
                            background: 'rgba(140, 250, 226, 0.18)',
                            border: '1px solid rgba(140, 250, 226, 0.45)',
                            color: '#8CFAE2',
                            fontSize: 10,
                            fontWeight: 700,
                            zIndex: 2
                          }}
                        >
                          GTA V
                        </span>
                      )}

                      {st.era === 'custom' && (
                        <span
                          style={{
                            position: 'absolute',
                            top: 8,
                            left: 8,
                            padding: '1px 6px',
                            borderRadius: 4,
                            background: 'rgba(255, 118, 184, 0.2)',
                            border: '1px solid rgba(255, 118, 184, 0.5)',
                            color: '#FF9FD0',
                            fontSize: 10,
                            fontWeight: 700,
                            zIndex: 2
                          }}
                        >
                          自定义
                        </span>
                      )}

                      {/* Visibility toggle pill in top-right */}
                      <button
                        type="button"
                        onClick={() => toggleStationVisible(st.id)}
                        title={isHidden ? '点击在 HUD 中显示此电台' : '点击在 HUD 中隐藏此电台'}
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          padding: '3px 7px',
                          borderRadius: 999,
                          border: isHidden
                            ? '1px solid rgba(255,255,255,0.16)'
                            : '1px solid rgba(140,250,226,0.45)',
                          background: isHidden
                            ? 'rgba(20,20,28,0.85)'
                            : 'rgba(140,250,226,0.18)',
                          color: isHidden ? 'rgba(255,255,255,0.6)' : '#8CFAE2',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          zIndex: 2
                        }}
                      >
                        {isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                        {isHidden ? '隐藏' : '显示'}
                      </button>

                      <div
                        style={{
                          borderRadius: 6,
                          overflow: 'hidden',
                          filter: isHidden ? 'grayscale(0.8)' : 'none',
                          marginTop: 14
                        }}
                      >
                        <StationLogo
                          id={st.id}
                          name={st.name}
                          era={st.era}
                          logoUrl={st.logoUrl}
                          size={116}
                        />
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          width: '100%'
                        }}
                      >
                        {st.name}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          style={ghostBtn}
                          onClick={() => void window.viRadio.toggleFavorite(st.id)}
                        >
                          <Star
                            size={13}
                            fill={isFav ? '#F7C76A' : 'none'}
                            color={isFav ? '#F7C76A' : '#fff'}
                          />
                          {isFav ? '已收藏' : '收藏'}
                        </button>
                        <button
                          type="button"
                          style={ghostBtn}
                          title="立即试播"
                          onClick={() => void window.viRadio.playGTARadio(st.id)}
                        >
                          <Play size={13} />
                        </button>
                        {st.era === 'custom' && (
                          <>
                            <button
                              type="button"
                              style={{ ...ghostBtn, padding: '7px 8px' }}
                              title="更换自定义封面图片"
                              onClick={() => void handleChangeCustomLogo(st.id)}
                            >
                              <ImagePlus size={13} />
                            </button>
                            <button
                              type="button"
                              style={{ ...ghostBtn, padding: '7px 8px', color: '#F16B6B' }}
                              title="删除此自定义电台"
                              onClick={() => handleDeleteCustomStation(st.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
            </div>
          </div>
        )}

        {tab === 'appleMusic' && (
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
              Apple Music 接管与歌单管理
            </h2>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', marginBottom: 16 }}>
              通过 Windows SMTC 原生接管本机 Microsoft Store 官方 Apple Music 客户端（无损音质、零登录风险），并在下档 APPLE MUSIC 轮盘中添加您常用的歌单快捷磁贴。
            </p>

            {/* Live SMTC status */}
            <div style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 8,
                    overflow: 'hidden',
                    background: 'linear-gradient(135deg, #FA2D48, #6D1032)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {snapshot.appleMusic.thumbnailDataUrl ? (
                    <img
                      src={snapshot.appleMusic.thumbnailDataUrl}
                      alt=""
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <Music2 size={28} color="#fff" />
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, color: '#FA2D48', fontWeight: 700 }}>
                    {snapshot.appleMusic.playing
                      ? '● APPLE MUSIC 正在播放'
                      : snapshot.appleMusic.sessionActive
                        ? '● APPLE MUSIC 已连接（已暂停）'
                        : '○ 未检测到 Apple Music 会话（打开官方客户端即可自动连接）'}
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>
                    {snapshot.appleMusic.title || '暂无曲目'}
                  </div>
                  <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)' }}>
                    {snapshot.appleMusic.artist || 'Apple Music for Windows'}
                  </div>
                </div>
                <button
                  type="button"
                  style={ghostBtn}
                  onClick={() => void window.viRadio.playAppleMusicNowPlaying()}
                >
                  {snapshot.appleMusic.playing ? '暂停' : '播放'}
                </button>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 12 }}>
                <input
                  type="checkbox"
                  checked={s.autoSwitchOnAppleMusic}
                  onChange={(e) => patch({ autoSwitchOnAppleMusic: e.target.checked })}
                />
                检测到 Apple Music 开始播放时，自动暂停当前 GTA6 电台（互斥防叠音）
              </label>
            </div>

            {/* Add playlist form */}
            <div style={cardStyle}>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
                添加 Apple Music 歌单到 HUD 下档轮盘
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <input
                  style={inputStyle}
                  placeholder="粘贴 Apple Music 歌单 / 专辑 / 电台分享链接，例如 https://music.apple.com/cn/playlist/..."
                  value={playlistUrl}
                  onChange={(e) => setPlaylistUrl(e.target.value)}
                />
                <div style={{ display: 'flex', gap: 10 }}>
                  <input
                    style={{ ...inputStyle, flex: 1 }}
                    placeholder="自定义名称（留空则自动抓取歌单标题与封面）"
                    value={playlistNameOverride}
                    onChange={(e) => setPlaylistNameOverride(e.target.value)}
                  />
                  <button
                    type="button"
                    style={primaryBtn}
                    disabled={addingPlaylist}
                    onClick={() => void handleAddPlaylist()}
                  >
                    <Plus size={15} />
                    {addingPlaylist ? '解析中...' : '添加歌单'}
                  </button>
                </div>
                {playlistError && (
                  <div style={{ fontSize: 12, color: '#F16B6B' }}>{playlistError}</div>
                )}
              </div>
            </div>

            {/* Added playlists */}
            <div style={cardStyle}>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
                已添加歌单（{s.appleMusicPlaylists.length}）
              </div>
              {s.appleMusicPlaylists.length === 0 ? (
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>
                  还没有添加歌单。在 Apple Music 中右键任意歌单 →「拷贝链接」，粘贴到上方即可自动生成带封面的 HUD 电台磁贴。
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {s.appleMusicPlaylists.map((pl) => (
                    <div
                      key={pl.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        padding: 10,
                        borderRadius: 9,
                        background: '#10121a',
                        border: '1px solid rgba(255,255,255,0.08)'
                      }}
                    >
                      <div
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 6,
                          overflow: 'hidden',
                          background: '#FA2D48',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        {pl.artworkUrl ? (
                          <img
                            src={pl.artworkUrl}
                            alt=""
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <Music2 size={20} color="#fff" />
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700 }}>{pl.name}</div>
                        <div
                          style={{
                            fontSize: 11,
                            color: 'rgba(255,255,255,0.45)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {pl.deepLink}
                        </div>
                      </div>
                      <button
                        type="button"
                        style={ghostBtn}
                        onClick={() => void window.viRadio.playAppleMusicPlaylist(pl.id)}
                      >
                        <Play size={13} />
                        试播
                      </button>
                      <button
                        type="button"
                        style={{ ...ghostBtn, color: '#F16B6B' }}
                        onClick={() =>
                          patch({
                            appleMusicPlaylists: s.appleMusicPlaylists.filter((p) => p.id !== pl.id)
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
