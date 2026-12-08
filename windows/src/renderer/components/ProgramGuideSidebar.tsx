import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Search, X } from 'lucide-react'
import { formatTimestamp } from '../../shared/radioClock'
import type { GTARadioStation, GTARadioTrack } from '../../shared/types'

interface ProgramGuideSidebarProps {
  station: GTARadioStation
  isActiveStation: boolean
  currentTrackStart: number | null
  maxHeight: number
  onOpen: () => void
  onHoverList: (hovering: boolean) => void
  onSelectTrack: (track: GTARadioTrack) => void
}

export const ProgramGuideSidebar: React.FC<ProgramGuideSidebarProps> = ({
  station,
  isActiveStation,
  currentTrackStart,
  maxHeight,
  onOpen,
  onHoverList,
  onSelectTrack
}) => {
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLDivElement | null>(null)
  const centeredForStationRef = useRef<string | null>(null)

  const filteredTracks = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return station.tracks
    const compact = term.replace(/\s+/g, '')
    return station.tracks.filter((t) => {
      const titleL = t.title.toLowerCase()
      const artistL = t.artist.toLowerCase()
      return (
        titleL.includes(term) ||
        artistL.includes(term) ||
        titleL.replace(/\s+/g, '').includes(compact) ||
        artistL.replace(/\s+/g, '').includes(compact)
      )
    })
  }, [station.tracks, query])

  useEffect(() => {
    setQuery('')
    centeredForStationRef.current = null
  }, [station.id])

  useEffect(() => {
    if (!expanded || query.trim() || currentTrackStart === null) return
    if (centeredForStationRef.current === station.id) return
    const container = listRef.current
    if (!container) return
    const el = container.querySelector(`[data-track-start="${currentTrackStart}"]`) as HTMLElement | null
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior })
      centeredForStationRef.current = station.id
    }
  }, [expanded, currentTrackStart, station.id, query])

  const openPanel = () => {
    if (!expanded) {
      setExpanded(true)
      onOpen()
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 6
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {expanded && (
        <div
          onMouseEnter={() => onHoverList(true)}
          onMouseLeave={() => onHoverList(false)}
          style={{
            width: 310,
            height: Math.max(240, Math.min(520, maxHeight)),
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
            animation: 'viSlideUp 280ms cubic-bezier(0.18, 0.82, 0.28, 1)'
          }}
        >
          {/* Header */}
          <div
            style={{
              background: 'var(--vi-header)',
              padding: '11px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 14,
                  color: 'var(--vi-subtitle)',
                  lineHeight: 1.1,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {station.name}
              </div>
              <div style={{ fontSize: 21, fontWeight: 700, letterSpacing: '0.03em', lineHeight: 1.1 }}>
                PROGRAM SCHEDULE
              </div>
            </div>
            <button
              type="button"
              className="vi-btn-plain"
              onClick={() => setExpanded(false)}
              title="Close schedule"
              style={{ color: 'rgba(255,255,255,0.7)', padding: 4 }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Body */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              background: 'var(--vi-body)',
              display: 'flex',
              flexDirection: 'column',
              padding: '10px 0'
            }}
          >
            {/* Search bar */}
            <div
              style={{
                margin: '0 14px 8px',
                padding: '6px 9px',
                background: 'var(--vi-header)',
                display: 'flex',
                alignItems: 'center',
                gap: 7
              }}
            >
              <Search size={14} color="rgba(255,255,255,0.62)" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Find a track or artist..."
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#FFFFFF',
                  fontFamily: 'var(--vi-font-cond)',
                  fontSize: 15
                }}
              />
              {query && (
                <button
                  type="button"
                  className="vi-btn-plain"
                  onClick={() => setQuery('')}
                  style={{ color: 'rgba(255,255,255,0.65)' }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Track list */}
            <div
              ref={listRef}
              className="vi-scroll"
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '0 8px'
              }}
            >
              {filteredTracks.length === 0 ? (
                <div
                  style={{
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 15,
                    color: 'rgba(255,255,255,0.72)'
                  }}
                >
                  No matching tracks
                </div>
              ) : (
                filteredTracks.map((track) => {
                  const isCurrent = isActiveStation && currentTrackStart === track.start
                  const isPast =
                    isActiveStation && currentTrackStart !== null && track.start < currentTrackStart

                  return (
                    <button
                      key={`${track.start}-${track.title}`}
                      type="button"
                      data-track-start={track.start}
                      className="vi-btn-plain"
                      onClick={() => {
                        onSelectTrack(track)
                        setQuery('')
                      }}
                      style={{
                        width: '100%',
                        height: 48,
                        padding: '0 8px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        textAlign: 'left',
                        background: isCurrent ? 'var(--vi-header)' : 'transparent',
                        transition: 'background 120ms ease'
                      }}
                    >
                      <Play
                        size={9}
                        fill="var(--vi-mint)"
                        color="var(--vi-mint)"
                        style={{ opacity: isCurrent ? 1 : 0, flexShrink: 0 }}
                      />
                      <span
                        style={{
                          width: 46,
                          textAlign: 'right',
                          fontSize: 13,
                          fontVariantNumeric: 'tabular-nums',
                          color: isCurrent
                            ? 'rgba(255,255,255,0.9)'
                            : isPast
                              ? 'rgba(255,255,255,0.72)'
                              : '#FFFFFF',
                          flexShrink: 0
                        }}
                      >
                        {formatTimestamp(track.start)}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 16,
                            fontWeight: isCurrent ? 700 : 600,
                            color: isCurrent
                              ? 'var(--vi-mint)'
                              : isPast
                                ? 'rgba(255,255,255,0.8)'
                                : '#FFFFFF',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            lineHeight: 1.1
                          }}
                        >
                          {track.title}
                        </div>
                        {track.artist && (
                          <div
                            style={{
                              fontSize: 13,
                              color: 'rgba(255,255,255,0.75)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              lineHeight: 1.1
                            }}
                          >
                            {track.artist}
                          </div>
                        )}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Trigger button */}
      <button
        type="button"
        className="vi-btn-plain"
        onMouseEnter={openPanel}
        onClick={() => {
          const next = !expanded
          setExpanded(next)
          if (next) onOpen()
        }}
        style={{
          height: 30,
          padding: '0 12px',
          background: 'var(--vi-header)',
          display: 'flex',
          alignItems: 'center',
          fontSize: 15,
          fontWeight: 700,
          letterSpacing: '0.04em'
        }}
      >
        <span
          className="vi-outlined-sm"
          style={{ color: expanded ? 'var(--vi-mint)' : '#FFFFFF' }}
        >
          PROGRAM GUIDE
        </span>
      </button>
    </div>
  )
}
