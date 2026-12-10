import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  Settings,
  SkipBack,
  SkipForward,
  Star
} from 'lucide-react'
import { BUILTIN_VEHICLE_CONTROLS } from '../../shared/defaults'
import {
  CATEGORY_ORDER,
  createCursor,
  cursorIndex,
  moveCursor,
  neighborCategory,
  placeCursor,
  type VIRadioCursor
} from '../../shared/navigation'
import { getStationLiveSnapshot } from '../../shared/radioClock'
import type {
  AppleMusicCarouselItem,
  GTARadioStation,
  NativeNavAction,
  OverlayStateSnapshot,
  VehicleCarouselItem,
  VehicleRadioStatus,
  VIRadioCategory
} from '../../shared/types'
import { useAudioFeedback } from '../hooks/useAudioFeedback'
import { CategoryRail } from './CategoryRail'
import { GTA6BlurBackdrop } from './GTA6BlurBackdrop'
import { ProgramGuideSidebar } from './ProgramGuideSidebar'
import { StationCarousel } from './StationCarousel'
import { VehicleHUD } from './VehicleHUD'

const OVERLAY_EXIT_MS = 180

export const OverlayApp: React.FC = () => {
  const [snapshot, setSnapshot] = useState<OverlayStateSnapshot | null>(null)
  const [backdrop, setBackdrop] = useState<{ url: string | undefined; seq: number }>({
    url: undefined,
    seq: 0
  })
  const [isShown, setIsShown] = useState(false)
  const [category, setCategory] = useState<VIRadioCategory>('radio')
  const [catDirection, setCatDirection] = useState<'up' | 'down'>('down')
  const [catAnimKey, setCatAnimKey] = useState(0)
  const [cursors, setCursors] = useState<Record<VIRadioCategory, VIRadioCursor>>({
    vehicle: createCursor(0),
    radio: createCursor(0),
    appleMusic: createCursor(0)
  })
  const [hudPosition, setHudPosition] = useState(0)
  const [hintsVisible, setHintsVisible] = useState(false)
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight })
  const foregroundRef = useRef<HTMLDivElement | null>(null)
  const isShownRef = useRef(false)
  const wasLogicalVisibleRef = useRef(false)
  const programListHoveredRef = useRef(false)
  const hintTimerRef = useRef<number | null>(null)
  const lastPresentationRef = useRef(-1)
  const lastVolumeTickRef = useRef(0)
  const pendingFocusStationIdRef = useRef<string | null>(null)

  const playTick = useAudioFeedback(
    snapshot?.settings.selectionSoundEnabled ?? true,
    snapshot?.settings.selectionSoundVolume ?? 0.72
  )

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    window.viRadio.getState().then((s) => setSnapshot(s))
    const unsubState = window.viRadio.onState((next) =>
      setSnapshot((prev) => (prev ? { ...prev, ...next } : null))
    )
    const unsubCatalog = window.viRadio.onCatalog((stations) =>
      setSnapshot((prev) => (prev ? { ...prev, stations } : prev))
    )
    const unsubBackdrop = window.viRadio.onBackdrop(({ dataUrl, seq }) =>
      setBackdrop({ url: dataUrl, seq })
    )
    return () => {
      unsubState()
      unsubCatalog()
      unsubBackdrop()
    }
  }, [])

  const handleBackdropReady = useCallback((seq: number) => {
    window.viRadio.notifyBackdropReady(seq)
  }, [])

  // Coordinate smooth ease-in / ease-out animation with main-process BrowserWindow show/hide:
  // - On enter: wait 2 rAFs after ShowWindow so Chromium commits a transparent frame first, then transition 0 -> 1.
  // - On exit: transition 1 -> 0, then wait 2 rAFs at opacity: 0 before notifying main to call win.hide() so DWM
  //   caches a fully transparent surface (eliminating the full-screen stale-frame flash on next open!).
  useEffect(() => {
    if (!snapshot) return
    let cancelled = false
    let raf1: number | null = null
    let raf2: number | null = null
    let exitTimer: number | null = null
    const el = foregroundRef.current
    let onTransitionEnd: ((e: TransitionEvent) => void) | null = null

    const cancelRafs = () => {
      if (raf1 !== null) {
        window.cancelAnimationFrame(raf1)
        raf1 = null
      }
      if (raf2 !== null) {
        window.cancelAnimationFrame(raf2)
        raf2 = null
      }
    }

    if (snapshot.visible) {
      wasLogicalVisibleRef.current = true
      if (!isShownRef.current) {
        raf1 = window.requestAnimationFrame(() => {
          raf1 = null
          if (cancelled) return
          raf2 = window.requestAnimationFrame(() => {
            raf2 = null
            if (cancelled) return
            isShownRef.current = true
            setIsShown(true)
          })
        })
      }
    } else if (wasLogicalVisibleRef.current) {
      wasLogicalVisibleRef.current = false
      const closingPresentationId = snapshot.presentationId
      const wasShown = isShownRef.current
      isShownRef.current = false
      setIsShown(false)

      let notified = false
      const notifyAfterTransparentCommit = () => {
        if (cancelled || notified) return
        notified = true
        if (exitTimer !== null) {
          window.clearTimeout(exitTimer)
          exitTimer = null
        }
        if (el && onTransitionEnd) {
          el.removeEventListener('transitionend', onTransitionEnd)
          onTransitionEnd = null
        }
        raf1 = window.requestAnimationFrame(() => {
          raf1 = null
          if (cancelled) return
          raf2 = window.requestAnimationFrame(() => {
            raf2 = null
            if (cancelled) return
            window.viRadio.notifyOverlayHidden(closingPresentationId)
          })
        })
      }

      if (!wasShown || !el) {
        notifyAfterTransparentCommit()
      } else {
        onTransitionEnd = (e: TransitionEvent) => {
          if (e.target === el && e.propertyName === 'opacity') {
            notifyAfterTransparentCommit()
          }
        }
        el.addEventListener('transitionend', onTransitionEnd)
        exitTimer = window.setTimeout(notifyAfterTransparentCommit, OVERLAY_EXIT_MS + 40)
      }
    }

    return () => {
      cancelled = true
      cancelRafs()
      if (exitTimer !== null) {
        window.clearTimeout(exitTimer)
      }
      if (el && onTransitionEnd) {
        el.removeEventListener('transitionend', onTransitionEnd)
      }
    }
  }, [snapshot?.visible, snapshot?.presentationId])

  // Order visible stations (excluding user-hidden ones), with favorites pinned first
  const orderedStations = useMemo<GTARadioStation[]>(() => {
    if (!snapshot) return []
    const favSet = new Set(snapshot.settings.favorites)
    const hiddenSet = new Set(snapshot.settings.hiddenStations ?? [])
    const favs: GTARadioStation[] = []
    const rest: GTARadioStation[] = []
    for (const st of snapshot.stations) {
      if (hiddenSet.has(st.id)) continue
      if (favSet.has(st.id)) favs.push(st)
      else rest.push(st)
    }
    return [...favs, ...rest]
  }, [snapshot?.stations, snapshot?.settings.favorites, snapshot?.settings.hiddenStations])

  // Keep radio cursor pinned to the same station when toggling favorite (F) re-sorts the list
  useEffect(() => {
    const targetId = pendingFocusStationIdRef.current
    if (!targetId || orderedStations.length === 0) return
    const nextIdx = orderedStations.findIndex((st) => st.id === targetId)
    pendingFocusStationIdRef.current = null
    if (nextIdx >= 0) {
      setCursors((prev) => ({
        ...prev,
        radio: placeCursor(prev.radio, nextIdx, orderedStations.length)
      }))
    }
  }, [orderedStations])

  const vehicleItems = useMemo<VehicleCarouselItem[]>(() => {
    const builtins: VehicleCarouselItem[] = BUILTIN_VEHICLE_CONTROLS.map((c) => ({
      kind: 'control',
      controlId: c.id,
      title: c.title
    }))
    const apps: VehicleCarouselItem[] = (snapshot?.settings.quickApps ?? []).map((app) => ({
      kind: 'app',
      app
    }))
    return [...builtins, ...apps]
  }, [snapshot?.settings.quickApps])

  const appleItems = useMemo<AppleMusicCarouselItem[]>(() => {
    const list: AppleMusicCarouselItem[] = [
      { kind: 'nowPlaying', id: 'apple-music-now-playing', title: 'APPLE MUSIC' }
    ]
    for (const pl of snapshot?.settings.appleMusicPlaylists ?? []) {
      list.push({ kind: 'playlist', id: pl.id, playlist: pl })
    }
    return list
  }, [snapshot?.settings.appleMusicPlaylists])

  const resetHintTimer = useCallback(() => {
    setHintsVisible(false)
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current)
    hintTimerRef.current = window.setTimeout(() => {
      setHintsVisible(true)
    }, 5000)
  }, [])

  useEffect(() => {
    if (!snapshot || !snapshot.visible) {
      setHintsVisible(false)
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current)
      return
    }
    if (snapshot.presentationId !== lastPresentationRef.current) {
      lastPresentationRef.current = snapshot.presentationId
      resetHintTimer()
      if (snapshot.playback.kind === 'gtaRadio') {
        const playingStationId = snapshot.playback.stationId
        const idx = orderedStations.findIndex((s) => s.id === playingStationId)
        setCategory('radio')
        if (idx >= 0) {
          setCursors((prev) => ({
            ...prev,
            radio: placeCursor(prev.radio, idx, orderedStations.length)
          }))
        }
      } else if (snapshot.playback.kind === 'appleMusic') {
        setCategory('appleMusic')
      }
    }
  }, [snapshot, orderedStations, resetHintTimer])

  // Auto-switch Vehicle HUD to Sound System page on volume change
  useEffect(() => {
    if (!snapshot) return
    if (snapshot.volumeBumpTick !== lastVolumeTickRef.current) {
      lastVolumeTickRef.current = snapshot.volumeBumpTick
      setHudPosition((pos) => {
        const cur = ((pos % 3) + 3) % 3
        if (cur === 2) return pos
        const dist = (2 - cur + 3) % 3
        return pos + (dist === 1 ? 1 : -1)
      })
    }
  }, [snapshot?.volumeBumpTick])

  const getCountFor = useCallback(
    (cat: VIRadioCategory) =>
      cat === 'vehicle'
        ? vehicleItems.length
        : cat === 'radio'
          ? orderedStations.length
          : appleItems.length,
    [vehicleItems.length, orderedStations.length, appleItems.length]
  )

  const activateIndex = useCallback(
    (cat: VIRadioCategory, index: number, explicitTrigger: boolean) => {
      if (!snapshot) return
      if (cat === 'radio') {
        const station = orderedStations[index]
        if (!station) return
        const isCurrentActive =
          snapshot.playback.kind === 'gtaRadio' &&
          snapshot.playback.stationId === station.id &&
          snapshot.playback.status !== 'error'
        if (explicitTrigger && isCurrentActive) {
          void window.viRadio.toggleGTARadioPause()
        } else {
          void window.viRadio.playGTARadio(station.id)
        }
      } else if (cat === 'vehicle') {
        if (!explicitTrigger) return
        const item = vehicleItems[index]
        if (!item) return
        if (item.kind === 'control') {
          void window.viRadio.triggerVehicleControl(item.controlId)
        } else {
          void window.viRadio.launchQuickApp(item.app.id)
        }
      } else if (cat === 'appleMusic') {
        const item = appleItems[index]
        if (!item) return
        if (item.kind === 'nowPlaying') {
          if (explicitTrigger && snapshot.playback.kind === 'appleMusic') {
            void window.viRadio.appleMusicCommand('toggle')
          } else {
            void window.viRadio.playAppleMusicNowPlaying()
          }
        } else if (explicitTrigger) {
          void window.viRadio.playAppleMusicPlaylist(item.playlist.id)
        }
      }
    },
    [snapshot, orderedStations, vehicleItems, appleItems]
  )

  const moveStation = useCallback(
    (offset: number) => {
      if (!snapshot || offset === 0) return
      const count = getCountFor(category)
      if (count <= 0) return
      resetHintTimer()
      const nextCursor = moveCursor(cursors[category], offset)
      setCursors((prev) => ({ ...prev, [category]: nextCursor }))

      const nextIdx = cursorIndex(nextCursor, count) ?? 0
      const isFav =
        category === 'radio' &&
        snapshot.settings.favorites.includes(orderedStations[nextIdx]?.id ?? '')
      playTick(isFav)

      if (!snapshot.settings.confirmMode && category === 'radio') {
        activateIndex('radio', nextIdx, false)
      }
    },
    [snapshot, category, cursors, getCountFor, orderedStations, playTick, activateIndex, resetHintTimer]
  )

  const switchCategory = useCallback(
    (target: VIRadioCategory) => {
      if (target === category) return
      const oldIdx = CATEGORY_ORDER.indexOf(category)
      const newIdx = CATEGORY_ORDER.indexOf(target)
      setCatDirection(newIdx > oldIdx ? 'up' : 'down')
      setCatAnimKey((k) => k + 1)
      resetHintTimer()
      playTick(false)
      setCategory(target)
    },
    [category, playTick, resetHintTimer]
  )

  const handleCardClick = useCallback(
    (index: number) => {
      if (!snapshot) return
      const count = getCountFor(category)
      const currentIdx = cursorIndex(cursors[category], count)
      resetHintTimer()
      if (currentIdx === index) {
        playTick(true)
        activateIndex(category, index, true)
      } else {
        setCursors((prev) => ({ ...prev, [category]: placeCursor(prev[category], index, count) }))
        playTick(false)
        if (!snapshot.settings.confirmMode && category === 'radio') {
          activateIndex('radio', index, false)
        } else if (category !== 'radio') {
          activateIndex(category, index, true)
        }
      }
    },
    [snapshot, category, cursors, getCountFor, playTick, activateIndex, resetHintTimer]
  )

  const advanceHud = useCallback(() => {
    resetHintTimer()
    playTick(false)
    setHudPosition((p) => p + 1)
  }, [resetHintTimer, playTick])

  const selectHudPage = useCallback(
    (idx: number) => {
      resetHintTimer()
      setHudPosition((p) => {
        const cur = ((p % 3) + 3) % 3
        const dist = (idx - cur + 3) % 3
        return dist === 0 ? p : p + (dist === 1 ? 1 : -1)
      })
    },
    [resetHintTimer]
  )

  const handleNavAction = useCallback(
    (action: NativeNavAction) => {
      if (!snapshot?.visible) return
      switch (action) {
        case 'left':
          moveStation(-1)
          break
        case 'right':
          moveStation(1)
          break
        case 'up':
          switchCategory(neighborCategory(category, -1))
          break
        case 'down':
          switchCategory(neighborCategory(category, 1))
          break
        case 'hud_next':
          advanceHud()
          break
        case 'confirm': {
          const idx = cursorIndex(cursors[category], getCountFor(category))
          if (idx !== null) {
            playTick(true)
            activateIndex(category, idx, true)
          }
          break
        }
        case 'favorite': {
          if (category === 'radio') {
            const idx = cursorIndex(cursors.radio, orderedStations.length)
            if (idx !== null && orderedStations[idx]) {
              const targetId = orderedStations[idx].id
              pendingFocusStationIdRef.current = targetId
              void window.viRadio.toggleFavorite(targetId)
              playTick(true)
            }
          }
          break
        }
        case 'audio_next': {
          playTick(true)
          void window.viRadio.setAudioOutput('')
          // Jump HUD to Page 2 (Sound System) so the newly active output device is immediately visible
          selectHudPage(2)
          break
        }
        case 'apple_prev':
          if (category === 'appleMusic') void window.viRadio.appleMusicCommand('previous')
          break
        case 'apple_next':
          if (category === 'appleMusic') void window.viRadio.appleMusicCommand('next')
          break
        case 'escape':
          void window.viRadio.dismissOverlay()
          break
      }
    },
    [
      snapshot?.visible,
      category,
      cursors,
      orderedStations,
      moveStation,
      switchCategory,
      advanceHud,
      selectHudPage,
      getCountFor,
      playTick,
      activateIndex
    ]
  )

  // Listen to native Win32 WH_KEYBOARD_LL nav events (works while holding Alt without stealing focus!)
  useEffect(() => {
    return window.viRadio.onNav((action) => {
      handleNavAction(action)
    })
  }, [handleNavAction])

  // Also support direct keyboard input when overlay is focused (toggle mode / preview / Program Guide locked open)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!snapshot?.visible || snapshot.holdSession) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') (e.target as HTMLElement).blur()
        return
      }

      if (e.key === 'Escape') {
        e.preventDefault()
        handleNavAction('escape')
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        handleNavAction('right')
      } else if (e.key === 'ArrowLeft' || e.key === '`' || e.key === '~') {
        e.preventDefault()
        handleNavAction('left')
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        handleNavAction('up')
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        handleNavAction('down')
      } else if (e.key === ' ' || e.key === 'w' || e.key === 'W') {
        e.preventDefault()
        handleNavAction('hud_next')
      } else if (e.key === 'Enter') {
        e.preventDefault()
        handleNavAction('confirm')
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        handleNavAction('favorite')
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault()
        handleNavAction('audio_next')
      } else if (e.key === '[') {
        e.preventDefault()
        handleNavAction('apple_prev')
      } else if (e.key === ']') {
        e.preventDefault()
        handleNavAction('apple_next')
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [snapshot?.visible, snapshot?.holdSession, handleNavAction])

  // Mouse wheel navigation
  const wheelAccumRef = useRef({ x: 0, y: 0, t: 0 })
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (programListHoveredRef.current) return
      const now = performance.now()
      if (now - wheelAccumRef.current.t > 180) {
        wheelAccumRef.current = { x: 0, y: 0, t: now }
      }
      wheelAccumRef.current.t = now
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        wheelAccumRef.current.x += e.deltaX
        if (Math.abs(wheelAccumRef.current.x) >= 35) {
          moveStation(wheelAccumRef.current.x > 0 ? 1 : -1)
          wheelAccumRef.current.x = 0
        }
      } else {
        wheelAccumRef.current.y += e.deltaY
        if (Math.abs(wheelAccumRef.current.y) >= 45) {
          if (e.shiftKey) {
            switchCategory(neighborCategory(category, wheelAccumRef.current.y > 0 ? 1 : -1))
          } else {
            moveStation(wheelAccumRef.current.y > 0 ? 1 : -1)
          }
          wheelAccumRef.current.y = 0
        }
      }
    },
    [category, moveStation, switchCategory]
  )

  if (!snapshot) return null

  const sideWidth = 190
  const sideSpacing = 14
  const cardSpacing = 12
  const availableCardWidth = viewport.w - 2 * (sideWidth + sideSpacing) - 4 * cardSpacing
  const cardSize = Math.min(134, Math.max(64, Math.floor(availableCardWidth / 5)))
  const rowHeight = Math.max(34, Math.round(cardSize * 0.34))
  const topHeight = Math.max(cardSize + 18, rowHeight * 3)
  const topInset = Math.max(32, Math.round(viewport.h * 0.048))
  const carouselWidth = 5 * cardSize + 4 * cardSpacing
  const hudWidth = Math.round(Math.min(410, Math.max(290, viewport.w * 0.225)))

  const activeIdx = cursorIndex(cursors[category], getCountFor(category)) ?? 0
  const selectedRadioStation = category === 'radio' ? orderedStations[activeIdx] : null
  const isSelectedRadioActive =
    selectedRadioStation != null &&
    snapshot.playback.kind === 'gtaRadio' &&
    snapshot.playback.stationId === selectedRadioStation.id

  const isSelectedRadioPlaying =
    isSelectedRadioActive &&
    snapshot.playback.kind === 'gtaRadio' &&
    (snapshot.playback.status === 'playing' || snapshot.playback.status === 'starting')

  const enterActionLabel = (() => {
    if (category === 'radio') {
      return isSelectedRadioPlaying ? 'TURN OFF' : 'TURN ON'
    }
    if (category === 'vehicle') {
      const item = vehicleItems[activeIdx]
      return item?.kind === 'app' ? 'LAUNCH' : 'ACTIVATE'
    }
    const appleItem = appleItems[activeIdx]
    if (appleItem?.kind === 'playlist') return 'LAUNCH'
    return snapshot.appleMusic.playing ? 'PAUSE' : 'PLAY'
  })()

  const selectedRadioSnapshot = selectedRadioStation
    ? isSelectedRadioActive && snapshot.timeline
      ? snapshot.timeline
      : getStationLiveSnapshot(selectedRadioStation)
    : null

  const radioStatus: VehicleRadioStatus = (() => {
    if (snapshot.playback.kind === 'gtaRadio') {
      if (snapshot.playback.status === 'playing') return 'PLAYING'
      if (snapshot.playback.status === 'starting') return 'TUNING'
      if (snapshot.playback.status === 'paused') return 'PAUSED'
      return 'NO SIGNAL'
    }
    if (snapshot.playback.kind === 'appleMusic') {
      return snapshot.appleMusic.playing ? 'PLAYING' : 'PAUSED'
    }
    return 'OFF'
  })()

  // Match GTA6 video: when radio/music is OFF or paused, desaturate & dim the radio strip
  const stripDesaturated =
    category === 'radio'
      ? snapshot.playback.kind !== 'gtaRadio' || snapshot.playback.status === 'paused'
      : category === 'appleMusic'
        ? !snapshot.appleMusic.playing
        : false

  const darkness = snapshot.settings.darkness
  const useGaussianPhoto = snapshot.settings.blurMode === 'gaussian'

  const handleRightPowerClick = () => {
    handleNavAction('confirm')
  }

  return (
    <div
      className="vi-overlay-root"
      onWheel={(e) => {
        if (snapshot.visible) handleWheel(e)
      }}
      onClick={() => {
        if (snapshot.visible) void window.viRadio.dismissOverlay()
      }}
    >
      {/* Layer 1: True desktop optical bokeh + macro-edge-only chromatic aberration */}
      {useGaussianPhoto ? (
        <GTA6BlurBackdrop
          imageUrl={backdrop.url}
          backdropSeq={backdrop.seq}
          visible={isShown}
          blurStrength={snapshot.settings.blurStrength}
          chromaticAberration={snapshot.settings.chromaticAberration ?? 0.65}
          darkness={darkness}
          onFrameReady={handleBackdropReady}
        />
      ) : (
        <div
          className={`vi-backdrop ${isShown ? 'visible-state' : 'hidden-state'}`}
          style={{
            background:
              snapshot.settings.blurMode === 'acrylic'
                ? `rgba(14, 15, 22, ${(0.12 + darkness * 0.4).toFixed(2)})`
                : `radial-gradient(ellipse at top center, rgba(22,24,36,${(0.32 + darkness * 0.5).toFixed(2)}), rgba(8,9,14,${(0.46 + darkness * 0.42).toFixed(2)}))`
          }}
        />
      )}

      {/* Layer 2: Sharp foreground GTA6 HUD */}
      <div
        ref={foregroundRef}
        className={`vi-foreground ${isShown ? 'visible-state' : 'hidden-state'}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          paddingTop: topInset
        }}
      >
        {/* Top-right subtle settings button */}
        <button
          type="button"
          className="vi-btn-plain"
          onClick={(e) => {
            e.stopPropagation()
            void window.viRadio.openSettings()
          }}
          title="Open Settings"
          style={{
            position: 'fixed',
            top: 18,
            right: 22,
            width: 34,
            height: 34,
            borderRadius: '50%',
            background: 'rgba(20, 20, 30, 0.52)',
            border: '1px solid rgba(255,255,255,0.22)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'rgba(255,255,255,0.84)',
            zIndex: 10
          }}
        >
          <Settings size={17} />
        </button>

        {/* Top selector row */}
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            gap: sideSpacing
          }}
        >
          {/* Left 3-tier rail + prev arrow */}
          <div
            style={{
              width: sideWidth,
              height: topHeight,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 12
            }}
          >
            <CategoryRail active={category} rowHeight={rowHeight} onSelect={switchCategory} />
            <button
              type="button"
              className="vi-btn-plain vi-outlined"
              onClick={() => moveStation(-1)}
              aria-label="Previous"
            >
              <ChevronLeft size={22} strokeWidth={2.6} />
            </button>
          </div>

          {/* Center carousel + details (animates vertically on category switch) */}
          <div
            key={catAnimKey}
            className={catDirection === 'up' ? 'vi-cat-enter-up' : 'vi-cat-enter-down'}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}
          >
            <StationCarousel
              category={category}
              cursor={cursors[category]}
              cardSize={cardSize}
              cardSpacing={cardSpacing}
              carouselWidth={carouselWidth}
              topHeight={topHeight}
              stripDesaturated={stripDesaturated}
              stations={orderedStations}
              vehicleItems={vehicleItems}
              vehicleStates={snapshot.vehicleStates}
              appleItems={appleItems}
              appleMusic={snapshot.appleMusic}
              onCardClick={handleCardClick}
            />

            {/* Details beneath position bar */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                maxWidth: 660,
                minHeight: 84
              }}
            >
              {category === 'radio' && selectedRadioStation && (
                <>
                  <div
                    style={{
                      position: 'relative',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8
                    }}
                  >
                    {snapshot.settings.favorites.includes(selectedRadioStation.id) && (
                      <Star
                        size={19}
                        fill="#F7C76A"
                        color="#F7C76A"
                        style={{
                          position: 'absolute',
                          left: -28,
                          filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.85))'
                        }}
                      />
                    )}
                    <span
                      className="vi-outlined-lg"
                      style={{
                        fontSize: 31,
                        fontWeight: 700,
                        letterSpacing: '0.02em',
                        lineHeight: 1.08
                      }}
                    >
                      {selectedRadioStation.name}
                    </span>
                    {isSelectedRadioActive &&
                      snapshot.playback.kind === 'gtaRadio' &&
                      snapshot.playback.status === 'starting' && (
                        <Loader2
                          size={19}
                          className="vi-spin"
                          style={{ position: 'absolute', right: -28, color: '#F3D36B' }}
                        />
                      )}
                  </div>

                  {stripDesaturated ? (
                    <div
                      className="vi-outlined"
                      style={{
                        marginTop: 2,
                        fontSize: 19,
                        color: 'rgba(255,255,255,0.82)'
                      }}
                    >
                      已关闭 · OFF
                    </div>
                  ) : (
                    selectedRadioSnapshot?.track && (
                      <>
                        <div
                          className="vi-outlined"
                          style={{
                            marginTop: 3,
                            fontSize: 21,
                            fontWeight: 600,
                            color: '#FFFFFF',
                            lineHeight: 1.15
                          }}
                        >
                          {selectedRadioSnapshot.track.title}
                        </div>
                        {selectedRadioSnapshot.track.artist && (
                          <div
                            className="vi-outlined-sm"
                            style={{
                              fontSize: 18,
                              color: 'rgba(255,255,255,0.86)',
                              lineHeight: 1.15
                            }}
                          >
                            {selectedRadioSnapshot.track.artist}
                          </div>
                        )}
                      </>
                    )
                  )}
                </>
              )}

              {category === 'vehicle' && (() => {
                const item = vehicleItems[activeIdx]
                if (!item) return null
                if (item.kind === 'control') {
                  const st = snapshot.vehicleStates[item.controlId]
                  return (
                    <>
                      <div className="vi-outlined-lg" style={{ fontSize: 30, fontWeight: 700 }}>
                        {item.title}
                      </div>
                      <div
                        className="vi-outlined"
                        style={{
                          marginTop: 2,
                          fontSize: 20,
                          color: st?.tone === 'active' ? '#B8DB91' : '#E4DB73'
                        }}
                      >
                        {st?.busy ? 'WORKING...' : st?.status ?? 'READY'}
                      </div>
                    </>
                  )
                }
                return (
                  <>
                    <div className="vi-outlined-lg" style={{ fontSize: 30, fontWeight: 700 }}>
                      {item.app.name.toUpperCase()}
                    </div>
                    <div className="vi-outlined" style={{ marginTop: 2, fontSize: 19, color: '#8CFAE2' }}>
                      PRESS ENTER / CLICK TO LAUNCH
                    </div>
                  </>
                )
              })()}

              {category === 'appleMusic' && (() => {
                const item = appleItems[activeIdx]
                if (!item) return null
                if (item.kind === 'nowPlaying') {
                  return (
                    <>
                      <div className="vi-outlined-lg" style={{ fontSize: 30, fontWeight: 700 }}>
                        APPLE MUSIC
                      </div>
                      {snapshot.appleMusic.title ? (
                        <>
                          <div className="vi-outlined" style={{ fontSize: 21, fontWeight: 600 }}>
                            {snapshot.appleMusic.title}
                          </div>
                          {snapshot.appleMusic.artist && (
                            <div
                              className="vi-outlined-sm"
                              style={{ fontSize: 18, color: 'rgba(255,255,255,0.86)' }}
                            >
                              {snapshot.appleMusic.artist}
                            </div>
                          )}
                        </>
                      ) : (
                        <div
                          className="vi-outlined"
                          style={{ fontSize: 19, color: 'rgba(255,255,255,0.78)' }}
                        >
                          {snapshot.appleMusic.sessionActive
                            ? 'PAUSED'
                            : 'PRESS ENTER OR CLICK TO PLAY APPLE MUSIC'}
                        </div>
                      )}

                      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 10 }}>
                        <button
                          type="button"
                          className="vi-btn-plain"
                          onClick={() => void window.viRadio.appleMusicCommand('previous')}
                          title="Previous Track ([)"
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: '50%',
                            background: 'rgba(75,75,96,0.86)',
                            border: '1.5px solid rgba(255,255,255,0.45)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <SkipBack size={16} />
                        </button>
                        <button
                          type="button"
                          className="vi-btn-plain"
                          onClick={() => {
                            if (snapshot.playback.kind === 'appleMusic' || snapshot.appleMusic.playing) {
                              void window.viRadio.appleMusicCommand('toggle')
                            } else {
                              void window.viRadio.playAppleMusicNowPlaying()
                            }
                          }}
                          title="Play / Pause (Enter)"
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: '50%',
                            background: '#FA2D48',
                            border: '2px solid #FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          {snapshot.appleMusic.playing ? (
                            <Pause size={18} fill="#fff" />
                          ) : (
                            <Play size={18} fill="#fff" />
                          )}
                        </button>
                        <button
                          type="button"
                          className="vi-btn-plain"
                          onClick={() => void window.viRadio.appleMusicCommand('next')}
                          title="Next Track (])"
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: '50%',
                            background: 'rgba(75,75,96,0.86)',
                            border: '1.5px solid rgba(255,255,255,0.45)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <SkipForward size={16} />
                        </button>
                      </div>
                    </>
                  )
                }

                return (
                  <>
                    <div className="vi-outlined-lg" style={{ fontSize: 30, fontWeight: 700 }}>
                      {item.playlist.name}
                    </div>
                    <div className="vi-outlined" style={{ fontSize: 19, color: '#FFD1DC' }}>
                      APPLE MUSIC PLAYLIST · PRESS ENTER OR CLICK TO LAUNCH
                    </div>
                  </>
                )
              })()}
            </div>

            {/* 5-second idle key hints */}
            <div
              className="vi-outlined-sm"
              style={{
                marginTop: 4,
                fontSize: 14,
                color: 'rgba(255,255,255,0.74)',
                letterSpacing: '0.03em',
                opacity: hintsVisible ? 1 : 0,
                transition: 'opacity 220ms ease-out',
                pointerEvents: 'none'
              }}
            >
              长按 Alt · ← / → 切换电台/选项 · ↑ / ↓ 切换选单 · Space 切换右下角菜单 · Enter 播放/暂停 · D 切换音频输出 · F 收藏 · 松开 Alt 关闭
            </div>
          </div>

          {/* Right arrow + dynamic ENTER keycap for TURN ON / TURN OFF */}
          <div
            style={{
              width: sideWidth,
              height: topHeight,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              gap: 12
            }}
          >
            <button
              type="button"
              className="vi-btn-plain vi-outlined"
              onClick={() => moveStation(1)}
              aria-label="Next"
            >
              <ChevronRight size={22} strokeWidth={2.6} />
            </button>
            <button
              type="button"
              className="vi-btn-plain"
              onClick={handleRightPowerClick}
              style={{ display: 'flex', alignItems: 'center', gap: 8 }}
            >
              <span
                style={{
                  padding: '0 8px',
                  height: 22,
                  borderRadius: 4,
                  background: '#FFFFFF',
                  border: '1.6px solid #000000',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#000000',
                  fontFamily: 'var(--vi-font-ui)',
                  fontSize: 11,
                  fontWeight: 900,
                  letterSpacing: '0.04em',
                  boxShadow: '0 1px 4px rgba(0,0,0,0.45)'
                }}
              >
                ENTER
              </span>
              <span className="vi-outlined" style={{ fontSize: 19, fontWeight: 700 }}>
                {enterActionLabel}
              </span>
            </button>
          </div>
        </div>

        {/* Bottom-left: Program Guide Sidebar */}
        {category === 'radio' && selectedRadioStation && (
          <div
            style={{
              position: 'fixed',
              left: Math.round(viewport.w * 0.017),
              bottom: Math.round(viewport.h * 0.027),
              zIndex: 6
            }}
          >
            <ProgramGuideSidebar
              station={selectedRadioStation}
              isActiveStation={isSelectedRadioActive}
              currentTrackStart={selectedRadioSnapshot?.track?.start ?? null}
              maxHeight={viewport.h - 2 * (topInset + topHeight)}
              onOpen={() => void window.viRadio.keepOverlayOpen()}
              onHoverList={(hovering) => {
                programListHoveredRef.current = hovering
              }}
              onSelectTrack={(track) => {
                if (isSelectedRadioActive) {
                  void window.viRadio.seekGTARadio(track.start)
                } else {
                  void window.viRadio.playGTARadio(selectedRadioStation.id, track.start)
                }
              }}
            />
          </div>
        )}

        {/* Bottom-right: 3-Page GTA Vehicle HUD */}
        <div
          style={{
            position: 'fixed',
            right: Math.round(viewport.w * 0.017),
            bottom: Math.round(viewport.h * 0.027),
            zIndex: 6
          }}
        >
          <VehicleHUD
            telemetry={snapshot.telemetry}
            playback={snapshot.playback}
            radioStatus={radioStatus}
            position={hudPosition}
            width={hudWidth}
            onAdvance={advanceHud}
            onSelectPage={selectHudPage}
            onCycleAudioOutput={() => {
              playTick(true)
              void window.viRadio.setAudioOutput('')
            }}
          />
        </div>
      </div>
    </div>
  )
}
