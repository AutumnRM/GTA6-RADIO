import React from 'react'
import {
  AppWindow,
  Coffee,
  Lock,
  Moon,
  Music2,
  Play,
  Sun,
  Volume2
} from 'lucide-react'
import { cursorIndex, getVisibleSlots, type VIRadioCursor } from '../../shared/navigation'
import type {
  AppleMusicCarouselItem,
  AppleMusicState,
  GTARadioStation,
  VehicleCarouselItem,
  VehicleControlId,
  VehicleControlRuntimeState,
  VIRadioCategory
} from '../../shared/types'
import { StationLogo } from './StationLogo'

interface StationCarouselProps {
  category: VIRadioCategory
  cursor: VIRadioCursor
  cardSize: number
  cardSpacing: number
  carouselWidth: number
  topHeight: number
  stripDesaturated: boolean
  stations: GTARadioStation[]
  vehicleItems: VehicleCarouselItem[]
  vehicleStates: Record<VehicleControlId, VehicleControlRuntimeState>
  appleItems: AppleMusicCarouselItem[]
  appleMusic: AppleMusicState
  onCardClick: (index: number) => void
}

function renderVehicleIcon(id: VehicleControlId, size: number) {
  const iconSize = Math.round(size * 0.4)
  switch (id) {
    case 'headlights':
      return <Sun size={iconSize} strokeWidth={1.75} />
    case 'nightShift':
      return <Moon size={iconSize} strokeWidth={1.75} />
    case 'caffeine':
      return <Coffee size={iconSize} strokeWidth={1.75} />
    case 'vehicleLock':
      return <Lock size={iconSize} strokeWidth={1.75} />
    case 'audioOutput':
      return <Volume2 size={iconSize} strokeWidth={1.75} />
  }
}

function vehicleToneColor(tone: VehicleControlRuntimeState['tone'], selected: boolean): string {
  if (tone === 'error') return '#EF8585'
  if (tone === 'unavailable') return 'rgba(180,180,189,0.42)'
  if (selected) {
    if (tone === 'auto') return '#F6EE8A'
    if (tone === 'active') return '#B8DB91'
    return '#FFFFFF'
  }
  return 'rgba(235, 236, 240, 0.78)'
}

export const StationCarousel: React.FC<StationCarouselProps> = ({
  category,
  cursor,
  cardSize,
  cardSpacing,
  carouselWidth,
  topHeight,
  stripDesaturated,
  stations,
  vehicleItems,
  vehicleStates,
  appleItems,
  appleMusic,
  onCardClick
}) => {
  const count =
    category === 'vehicle'
      ? vehicleItems.length
      : category === 'radio'
        ? stations.length
        : appleItems.length

  const step = cardSize + cardSpacing
  const activeIdx = cursorIndex(cursor, count) ?? 0
  const slots = count > 0 ? getVisibleSlots(cursor, 3) : []
  const thumbFraction = count > 1 ? activeIdx / (count - 1) : 0

  // Stationary GTA6 center reticle size matches the selected card's scaled footprint
  const reticleSize = Math.round(cardSize * 1.045)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      {/* 5-card sliding viewport with FIXED center white reticle */}
      <div
        style={{
          position: 'relative',
          width: carouselWidth,
          height: topHeight,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        {count === 0 ? (
          <div className="vi-outlined" style={{ fontSize: 22, opacity: 0.78 }}>
            NO ITEMS
          </div>
        ) : (
          <div
            style={{
              position: 'relative',
              width: carouselWidth,
              height: cardSize + 14,
              filter: stripDesaturated ? 'grayscale(0.58) brightness(0.64)' : 'none',
              transition: 'filter 240ms ease'
            }}
          >
            {slots.map((slotPos) => {
              const itemIndex = ((slotPos % count) + count) % count
              const delta = slotPos - cursor.position
              const isSelected = delta === 0
              const centerX = carouselWidth / 2 - cardSize / 2 + delta * step
              const visibleInWindow = Math.abs(delta) <= 2

              return (
                <button
                  key={`${category}-${slotPos}`}
                  type="button"
                  className="vi-btn-plain"
                  onClick={() => onCardClick(itemIndex)}
                  style={{
                    position: 'absolute',
                    top: 7,
                    left: 0,
                    width: cardSize,
                    height: cardSize,
                    transform: `translate3d(${centerX}px, 0, 0) scale(${isSelected ? 1.035 : 0.96})`,
                    transition:
                      'transform 230ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
                    opacity: visibleInWindow ? 1 : 0,
                    pointerEvents: visibleInWindow ? 'auto' : 'none',
                    border: '1px solid rgba(255,255,255,0.14)',
                    boxShadow: isSelected
                      ? '0 8px 24px rgba(0,0,0,0.48)'
                      : '0 4px 12px rgba(0,0,0,0.34)',
                    overflow: 'hidden',
                    background: category === 'vehicle' ? 'rgba(34, 36, 42, 0.78)' : '#14151a',
                    zIndex: isSelected ? 2 : 1
                  }}
                >
                  {category === 'radio' && (() => {
                    const station = stations[itemIndex]
                    return (
                      <StationLogo
                        id={station.id}
                        name={station.name}
                        era={station.era}
                        logoUrl={station.logoUrl}
                        size={cardSize}
                      />
                    )
                  })()}

                  {category === 'vehicle' && (() => {
                    const item = vehicleItems[itemIndex]
                    if (item.kind === 'control') {
                      const st = vehicleStates[item.controlId]
                      return (
                        <div
                          style={{
                            width: '100%',
                            height: '100%',
                            background: isSelected
                              ? 'rgba(54, 57, 68, 0.84)'
                              : 'rgba(36, 38, 46, 0.74)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: vehicleToneColor(st?.tone ?? 'neutral', isSelected),
                            transition: 'background 180ms ease, color 180ms ease'
                          }}
                        >
                          {renderVehicleIcon(item.controlId, cardSize)}
                        </div>
                      )
                    }
                    return (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          background: isSelected
                            ? 'rgba(54, 57, 68, 0.86)'
                            : 'rgba(36, 38, 46, 0.74)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          padding: 10
                        }}
                      >
                        {item.app.iconDataUrl ? (
                          <img
                            src={item.app.iconDataUrl}
                            alt={item.app.name}
                            draggable={false}
                            style={{
                              width: Math.round(cardSize * 0.44),
                              height: Math.round(cardSize * 0.44),
                              objectFit: 'contain'
                            }}
                          />
                        ) : (
                          <AppWindow size={Math.round(cardSize * 0.36)} color="#8CFAE2" />
                        )}
                      </div>
                    )
                  })()}

                  {category === 'appleMusic' && (() => {
                    const item = appleItems[itemIndex]
                    if (item.kind === 'nowPlaying') {
                      if (appleMusic.thumbnailDataUrl) {
                        return (
                          <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                            <img
                              src={appleMusic.thumbnailDataUrl}
                              alt="Apple Music"
                              draggable={false}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                            <div
                              style={{
                                position: 'absolute',
                                bottom: 6,
                                right: 6,
                                padding: '2px 6px',
                                background: 'rgba(250, 45, 72, 0.92)',
                                fontSize: 10,
                                fontWeight: 800,
                                letterSpacing: '0.06em',
                                color: '#fff'
                              }}
                            >
                              APPLE MUSIC
                            </div>
                          </div>
                        )
                      }
                      return (
                        <div
                          style={{
                            width: '100%',
                            height: '100%',
                            background: 'linear-gradient(145deg, #FA2D48, #B1124B 55%, #1A0B14)',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            padding: 10
                          }}
                        >
                          <Music2 size={Math.round(cardSize * 0.38)} color="#FFFFFF" strokeWidth={2.2} />
                          <span
                            className="vi-outlined-sm"
                            style={{
                              fontSize: 14,
                              fontWeight: 800,
                              letterSpacing: '0.05em',
                              color: '#FFFFFF'
                            }}
                          >
                            APPLE MUSIC
                          </span>
                        </div>
                      )
                    }

                    const pl = item.playlist
                    return (
                      <div
                        style={{
                          position: 'relative',
                          width: '100%',
                          height: '100%',
                          background: 'linear-gradient(145deg, #2D1224, #14121C)'
                        }}
                      >
                        {pl.artworkUrl ? (
                          <img
                            src={pl.artworkUrl}
                            alt={pl.name}
                            draggable={false}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 10,
                              gap: 6,
                              background: 'linear-gradient(145deg, #FA2D48, #4C1D95)'
                            }}
                          >
                            <Play size={Math.round(cardSize * 0.28)} color="#fff" fill="#fff" />
                            <span
                              className="vi-outlined-sm"
                              style={{
                                fontSize: 14,
                                fontWeight: 700,
                                textAlign: 'center',
                                lineHeight: 1.1
                              }}
                            >
                              {pl.name}
                            </span>
                          </div>
                        )}
                        <div
                          style={{
                            position: 'absolute',
                            top: 6,
                            left: 6,
                            padding: '1px 5px',
                            background: 'rgba(0,0,0,0.72)',
                            border: '1px solid rgba(255,255,255,0.22)',
                            fontSize: 9,
                            fontWeight: 700,
                            letterSpacing: '0.06em',
                            color: '#FFD1DC'
                          }}
                        >
                          PLAYLIST
                        </div>
                      </div>
                    )
                  })()}
                </button>
              )
            })}
          </div>
        )}

        {/* Fixed center white selection frame (GTA6 signature stationary reticle) */}
        {count > 0 && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: reticleSize,
              height: reticleSize,
              transform: 'translate(-50%, -50%)',
              border: '3px solid #FFFFFF',
              boxShadow: '0 0 0 1px rgba(0,0,0,0.65), 0 0 18px rgba(255,255,255,0.2)',
              pointerEvents: 'none',
              zIndex: 5
            }}
          />
        )}
      </div>

      {/* Compact GTA6 position bar + arrow keycaps */}
      {count > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8
          }}
        >
          <span className="vi-keycap-pill">←</span>
          <div
            style={{
              position: 'relative',
              width: 196,
              height: 3.5,
              background: 'rgba(255,255,255,0.28)',
              borderRadius: 1
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: -1.25,
                left: 0,
                width: 14,
                height: 6,
                background: '#FFFFFF',
                border: '1px solid #000000',
                transform: `translateX(${Math.round((196 - 14) * thumbFraction)}px)`,
                transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
              }}
            />
          </div>
          <span className="vi-keycap-pill">→</span>
        </div>
      )}
    </div>
  )
}
