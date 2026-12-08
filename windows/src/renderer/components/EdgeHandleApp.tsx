import React, { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { getStationTheme } from '../../shared/stationThemes'
import type { OverlayStateSnapshot } from '../../shared/types'

export const EdgeHandleApp: React.FC = () => {
  const [snapshot, setSnapshot] = useState<OverlayStateSnapshot | null>(null)
  const [hovered, setHovered] = useState(false)

  useEffect(() => {
    window.viRadio.getState().then((s) => setSnapshot(s))
    return window.viRadio.onState((next) =>
      setSnapshot((prev) => (prev ? { ...prev, ...next } : null))
    )
  }, [])

  const isLeft = snapshot?.settings.miniPlayerEdge === 'left'
  const stationId =
    snapshot?.playback.kind === 'gtaRadio' ? snapshot.playback.stationId : 'flash-fm'
  const isPlaying =
    snapshot?.playback.kind === 'gtaRadio' && snapshot.playback.status === 'playing'
  const theme = getStationTheme(stationId)

  return (
    <button
      type="button"
      className="vi-btn-plain"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => void window.viRadio.expandMiniPlayer()}
      onContextMenu={(e) => {
        e.preventDefault()
        void window.viRadio.toggleGTARadioPause()
      }}
      title="Click to expand Mini Player · Right-click to Play/Pause"
      style={{
        width: 37,
        height: 58,
        borderRadius: isLeft ? '0 10px 10px 0' : '10px 0 0 10px',
        background: `linear-gradient(180deg, ${theme.bgFrom}, ${theme.bgTo})`,
        border: '1px solid rgba(255,255,255,0.28)',
        borderLeft: isLeft ? 'none' : undefined,
        borderRight: !isLeft ? 'none' : undefined,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 4px 16px rgba(0,0,0,0.45)'
      }}
    >
      {hovered ? (
        isPlaying ? (
          <Pause size={16} color="#FFFFFF" fill="#FFFFFF" />
        ) : (
          <Play size={16} color="#FFFFFF" fill="#FFFFFF" />
        )
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 2.5,
            height: 22
          }}
        >
          {[0.45, 0.85, 0.65, 1, 0.55].map((h, i) => (
            <div
              key={i}
              style={{
                width: 3,
                height: Math.round(22 * h),
                borderRadius: 2,
                background: i % 2 === 0 ? theme.accent : '#FFFFFF',
                transformOrigin: 'bottom center',
                animation: isPlaying
                  ? `viSpectrumBounce ${0.52 + i * 0.11}s ease-in-out ${i * 0.08}s infinite`
                  : 'none',
                opacity: isPlaying ? 0.95 : 0.45
              }}
            />
          ))}
        </div>
      )}
    </button>
  )
}
