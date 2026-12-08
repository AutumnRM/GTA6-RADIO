import React, { useEffect, useRef, useState } from 'react'
import { GripHorizontal, PanelRightClose, Pause, Play } from 'lucide-react'
import { getStationTheme } from '../../shared/stationThemes'
import type { OverlayStateSnapshot } from '../../shared/types'
import { StationLogo } from './StationLogo'

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        opts: Record<string, unknown>
      ) => YTPlayerInstance
      PlayerState: {
        UNSTARTED: number
        ENDED: number
        PLAYING: number
        PAUSED: number
        BUFFERING: number
        CUED: number
      }
    }
    onYouTubeIframeAPIReady?: () => void
  }
}

interface YTPlayerInstance {
  loadVideoById: (opts: { videoId: string; startSeconds?: number }) => void
  playVideo: () => void
  pauseVideo: () => void
  stopVideo: () => void
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void
  unMute: () => void
  setVolume: (vol: number) => void
  getCurrentTime: () => number
  getDuration: () => number
  getPlayerState: () => number
  destroy: () => void
}

export const MiniPlayerApp: React.FC = () => {
  const [snapshot, setSnapshot] = useState<OverlayStateSnapshot | null>(null)
  const [hovered, setHovered] = useState(false)
  const [activeEngine, setActiveEngine] = useState<'bilibili' | 'youtube'>('bilibili')

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null)
  const ytReadyRef = useRef(false)
  const ytLoadingScriptRef = useRef(false)

  const engineRef = useRef<'bilibili' | 'youtube'>('bilibili')
  const activeStationIdRef = useRef<string>('')
  const pendingYtLoadRef = useRef<{
    stationId: string
    videoId: string
    startSeconds: number
  } | null>(null)
  const biliFallbackUrlsRef = useRef<string[]>([])
  const biliPendingSeekRef = useRef<number | null>(null)
  const dragStartRef = useRef<{ x: number; y: number } | null>(null)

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

  // Lazy-initialize YouTube IFrame API ONLY when user switches to YouTube source
  const ensureYouTubePlayer = () => {
    if (ytPlayerRef.current || ytLoadingScriptRef.current) return
    ytLoadingScriptRef.current = true

    const initPlayer = () => {
      if (!window.YT?.Player || ytPlayerRef.current) return
      ytPlayerRef.current = new window.YT.Player('yt-player-mount', {
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          iv_load_policy: 3
        },
        events: {
          onReady: (ev: { target: YTPlayerInstance }) => {
            ytReadyRef.current = true
            ev.target.unMute()
            ev.target.setVolume(100)
            window.viRadio.reportYouTubeEvent({ type: 'ready' })
            if (pendingYtLoadRef.current && engineRef.current === 'youtube') {
              const p = pendingYtLoadRef.current
              pendingYtLoadRef.current = null
              activeStationIdRef.current = p.stationId
              ev.target.loadVideoById({ videoId: p.videoId, startSeconds: p.startSeconds })
            }
          },
          onStateChange: (ev: { data: number; target: YTPlayerInstance }) => {
            if (engineRef.current !== 'youtube') return
            const st = window.YT?.PlayerState
            if (!st) return
            const currentTime = ev.target.getCurrentTime?.() ?? 0
            const duration = ev.target.getDuration?.() ?? 0
            const stationId = activeStationIdRef.current
            if (ev.data === st.PLAYING) {
              ev.target.unMute()
              window.viRadio.reportYouTubeEvent({
                type: 'playing',
                stationId,
                currentTime,
                duration
              })
            } else if (ev.data === st.PAUSED) {
              window.viRadio.reportYouTubeEvent({
                type: 'paused',
                stationId,
                currentTime,
                duration
              })
            } else if (ev.data === st.BUFFERING) {
              window.viRadio.reportYouTubeEvent({
                type: 'buffering',
                stationId,
                currentTime,
                duration
              })
            } else if (ev.data === st.ENDED) {
              ev.target.seekTo(0, true)
              ev.target.playVideo()
            }
          },
          onError: (ev: { data: number }) => {
            if (engineRef.current !== 'youtube') return
            window.viRadio.reportYouTubeEvent({
              type: 'error',
              stationId: activeStationIdRef.current,
              message: `YouTube error code ${ev.data}`
            })
          }
        }
      })
    }

    if (window.YT?.Player) {
      initPlayer()
    } else {
      window.onYouTubeIframeAPIReady = initPlayer
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      document.head.appendChild(script)
    }
  }

  // Native HTML5 <audio> events for Bilibili DASH direct audio stream
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const onLoadedMetadata = () => {
      if (engineRef.current !== 'bilibili') return
      if (biliPendingSeekRef.current !== null) {
        const target = Math.min(
          Math.max(0, biliPendingSeekRef.current),
          Math.max(0, (audio.duration || 0) - 1)
        )
        biliPendingSeekRef.current = null
        try {
          audio.currentTime = target
        } catch {
          // ignore
        }
      }
      void audio.play().catch(() => {})
    }

    const onPlaying = () => {
      if (engineRef.current !== 'bilibili') return
      window.viRadio.reportYouTubeEvent({
        type: 'playing',
        stationId: activeStationIdRef.current,
        currentTime: audio.currentTime || 0,
        duration: Number.isFinite(audio.duration) ? audio.duration : 0
      })
    }

    const onPause = () => {
      if (engineRef.current !== 'bilibili' || !activeStationIdRef.current) return
      window.viRadio.reportYouTubeEvent({
        type: 'paused',
        stationId: activeStationIdRef.current,
        currentTime: audio.currentTime || 0,
        duration: Number.isFinite(audio.duration) ? audio.duration : 0
      })
    }

    const onWaiting = () => {
      if (engineRef.current !== 'bilibili' || !activeStationIdRef.current) return
      window.viRadio.reportYouTubeEvent({
        type: 'buffering',
        stationId: activeStationIdRef.current,
        currentTime: audio.currentTime || 0,
        duration: Number.isFinite(audio.duration) ? audio.duration : 0
      })
    }

    const onError = () => {
      if (engineRef.current !== 'bilibili' || !activeStationIdRef.current) return
      const nextUrl = biliFallbackUrlsRef.current.shift()
      if (nextUrl) {
        const resumeAt = audio.currentTime || biliPendingSeekRef.current || 0
        biliPendingSeekRef.current = resumeAt
        audio.src = nextUrl
        audio.load()
        return
      }
      window.viRadio.reportYouTubeEvent({
        type: 'error',
        stationId: activeStationIdRef.current,
        message: 'Bilibili DASH stream error'
      })
    }

    audio.addEventListener('loadedmetadata', onLoadedMetadata)
    audio.addEventListener('playing', onPlaying)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('waiting', onWaiting)
    audio.addEventListener('error', onError)

    return () => {
      audio.removeEventListener('loadedmetadata', onLoadedMetadata)
      audio.removeEventListener('playing', onPlaying)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('waiting', onWaiting)
      audio.removeEventListener('error', onError)
    }
  }, [])

  // Subscribe to main-process audio commands (both Bilibili DASH & YouTube)
  useEffect(() => {
    return window.viRadio.onAudioCommand((cmd) => {
      const audio = audioRef.current
      const yt = ytPlayerRef.current

      if (cmd.type === 'load' && cmd.stationId) {
        const targetEngine = cmd.engine === 'youtube' ? 'youtube' : 'bilibili'
        engineRef.current = targetEngine
        setActiveEngine(targetEngine)
        activeStationIdRef.current = cmd.stationId
        const startSeconds = Math.max(0, Math.floor(cmd.startSeconds ?? 0))

        if (targetEngine === 'bilibili' && cmd.audioUrl && audio) {
          // Stop YouTube if previously active
          pendingYtLoadRef.current = null
          try {
            yt?.stopVideo()
          } catch {
            // ignore
          }
          biliFallbackUrlsRef.current = [...(cmd.backupUrls ?? [])]
          biliPendingSeekRef.current = startSeconds
          audio.loop = true
          audio.volume = 1
          audio.src = cmd.audioUrl
          audio.load()
        } else if (targetEngine === 'youtube' && cmd.videoId) {
          // Stop Bilibili audio if previously active
          if (audio) {
            audio.pause()
            audio.removeAttribute('src')
            audio.load()
          }
          ensureYouTubePlayer()
          if (ytPlayerRef.current && ytReadyRef.current) {
            ytPlayerRef.current.unMute()
            ytPlayerRef.current.loadVideoById({ videoId: cmd.videoId, startSeconds })
            ytPlayerRef.current.playVideo()
          } else {
            pendingYtLoadRef.current = {
              stationId: cmd.stationId,
              videoId: cmd.videoId,
              startSeconds
            }
          }
        }
      } else if (cmd.type === 'seek' && typeof cmd.startSeconds === 'number') {
        const sec = Math.max(0, cmd.startSeconds)
        if (engineRef.current === 'bilibili' && audio) {
          if (audio.readyState >= 1) {
            audio.currentTime = sec
            void audio.play().catch(() => {})
          } else {
            biliPendingSeekRef.current = sec
          }
        } else {
          yt?.seekTo(sec, true)
          yt?.playVideo()
        }
      } else if (cmd.type === 'pause') {
        if (engineRef.current === 'bilibili') {
          audio?.pause()
        } else {
          yt?.pauseVideo()
        }
      } else if (cmd.type === 'resume') {
        if (engineRef.current === 'bilibili') {
          void audio?.play().catch(() => {})
        } else {
          yt?.unMute()
          yt?.playVideo()
        }
      } else if (cmd.type === 'stop') {
        activeStationIdRef.current = ''
        pendingYtLoadRef.current = null
        biliPendingSeekRef.current = null
        if (audio) {
          audio.pause()
          audio.removeAttribute('src')
          audio.load()
        }
        try {
          yt?.stopVideo()
        } catch {
          // ignore
        }
      }
    })
  }, [])

  // Report accurate playback time every 2 seconds while playing
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!activeStationIdRef.current) return
      if (engineRef.current === 'bilibili') {
        const audio = audioRef.current
        if (audio && !audio.paused && Number.isFinite(audio.currentTime)) {
          window.viRadio.reportYouTubeEvent({
            type: 'time',
            stationId: activeStationIdRef.current,
            currentTime: audio.currentTime,
            duration: Number.isFinite(audio.duration) ? audio.duration : 0
          })
        }
      } else {
        const yt = ytPlayerRef.current
        if (!yt) return
        try {
          if (yt.getPlayerState() === window.YT?.PlayerState.PLAYING) {
            window.viRadio.reportYouTubeEvent({
              type: 'time',
              stationId: activeStationIdRef.current,
              currentTime: yt.getCurrentTime(),
              duration: yt.getDuration()
            })
          }
        } catch {
          // ignore
        }
      }
    }, 2000)
    return () => window.clearInterval(id)
  }, [])

  // Manual frameless window drag + dock-on-edge
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return
      window.viRadio.dragMiniMove(
        e.screenX - dragStartRef.current.x,
        e.screenY - dragStartRef.current.y
      )
    }
    const onUp = () => {
      if (!dragStartRef.current) return
      dragStartRef.current = null
      window.viRadio.dragMiniEnd()
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [])

  const isPlaying =
    snapshot?.playback.kind === 'gtaRadio' && snapshot.playback.status === 'playing'
  const activeGtaStationId =
    snapshot?.playback.kind === 'gtaRadio' ? snapshot.playback.stationId : null
  const activeStation = activeGtaStationId
    ? snapshot?.stations.find((s) => s.id === activeGtaStationId) ?? null
    : null
  const theme = getStationTheme(activeStation?.id ?? 'flash-fm')

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        background: '#0a0b10',
        borderRadius: 10,
        overflow: 'hidden',
        border: '1px solid rgba(255,255,255,0.18)'
      }}
    >
      {/* Hidden native HTML5 audio engine for Bilibili DASH */}
      <audio ref={audioRef} preload="auto" style={{ display: 'none' }} />

      {/* YouTube IFrame container (visible only in YouTube mode) */}
      <div
        id="yt-player-mount"
        style={{
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          display: activeEngine === 'youtube' ? 'block' : 'none'
        }}
      />

      {/* Sleek artwork card view when streaming Bilibili DASH pure audio */}
      {activeEngine === 'bilibili' && (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: `linear-gradient(135deg, ${theme.bgFrom}44, #0f1118 65%, ${theme.bgTo}55)`,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: '16px 18px'
          }}
        >
          {activeStation && (
            <div style={{ borderRadius: 8, overflow: 'hidden', flexShrink: 0, boxShadow: '0 6px 18px rgba(0,0,0,0.5)' }}>
              <StationLogo
                id={activeStation.id}
                name={activeStation.name}
                era={activeStation.era}
                logoUrl={activeStation.logoUrl}
                size={110}
              />
            </div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.1em',
                color: '#8CFAE2',
                marginBottom: 4
              }}
            >
              {activeStation?.era === 'custom'
                ? 'CUSTOM · BILIBILI DASH'
                : activeStation?.era === 'gta5'
                  ? 'GTA V · BILIBILI DASH'
                  : 'GTA VI · BILIBILI DASH'}
            </div>
            <div
              className="vi-outlined-sm"
              style={{
                fontSize: 22,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              {activeStation?.name ?? 'GTA RADIO'}
            </div>
            {snapshot?.timeline?.track ? (
              <>
                <div
                  style={{
                    fontSize: 15,
                    color: '#FFFFFF',
                    marginTop: 2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {snapshot.timeline.track.title}
                </div>
                {snapshot.timeline.track.artist && (
                  <div
                    style={{
                      fontSize: 13,
                      color: 'rgba(255,255,255,0.72)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {snapshot.timeline.track.artist}
                  </div>
                )}
              </>
            ) : (
              <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.68)', marginTop: 4 }}>
                FULL RADIO BROADCAST
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hover overlay controls */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: hovered
            ? 'linear-gradient(to bottom, rgba(0,0,0,0.55), transparent 40%, rgba(0,0,0,0.72))'
            : 'transparent',
          opacity: hovered ? 1 : 0,
          transition: 'opacity 180ms ease',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 10
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            className="vi-btn-plain"
            title="Drag to move (drag to screen edge to dock)"
            onMouseDown={(e) => {
              dragStartRef.current = { x: e.screenX, y: e.screenY }
              window.viRadio.startMiniDrag()
            }}
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              background: 'rgba(0,0,0,0.68)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'grab'
            }}
          >
            <GripHorizontal size={15} />
          </button>

          <button
            type="button"
            className="vi-btn-plain"
            title="Dock to screen edge"
            onClick={() => void window.viRadio.stowMiniPlayer()}
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              background: 'rgba(0,0,0,0.68)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <PanelRightClose size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="vi-btn-plain"
            onClick={() => void window.viRadio.toggleGTARadioPause()}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              background: 'rgba(0,0,0,0.72)',
              border: '1.5px solid rgba(255,255,255,0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            {isPlaying ? <Pause size={16} fill="#fff" /> : <Play size={16} fill="#fff" />}
          </button>
        </div>
      </div>
    </div>
  )
}
