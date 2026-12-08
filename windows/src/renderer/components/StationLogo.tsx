import React, { useEffect, useState } from 'react'
import { getStationTheme } from '../../shared/stationThemes'

interface StationLogoProps {
  id: string
  name: string
  era?: 'gta6' | 'gta5' | 'custom'
  logoUrl?: string
  size: number
}

export const StationLogo: React.FC<StationLogoProps> = React.memo(
  ({ id, name, era, logoUrl, size }) => {
    const [failed, setFailed] = useState(false)
    useEffect(() => {
      setFailed(false)
    }, [logoUrl])
    const theme = getStationTheme(id)

    if (logoUrl && !failed) {
      if (era === 'gta5') {
        return (
          <div
            style={{
              width: size,
              height: size,
              background: `linear-gradient(145deg, ${theme.bgFrom}, ${theme.bgTo})`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: Math.max(8, Math.round(size * 0.1))
            }}
          >
            <img
              src={logoUrl}
              alt={name}
              draggable={false}
              onError={() => setFailed(true)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                display: 'block'
              }}
            />
          </div>
        )
      }
      return (
        <img
          src={logoUrl}
          alt={name}
          draggable={false}
          onError={() => setFailed(true)}
          style={{
            width: size,
            height: size,
            objectFit: 'cover',
            display: 'block',
            background: '#141418'
          }}
        />
      )
    }

  return (
    <div
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${theme.bgFrom}, ${theme.bgTo})`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: Math.max(8, size * 0.09),
        textAlign: 'center',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 30% 20%, rgba(255,255,255,0.22), transparent 60%)',
          pointerEvents: 'none'
        }}
      />
      <span
        className="vi-outlined-sm"
        style={{
          fontSize: Math.max(13, Math.round(size * 0.165)),
          fontWeight: 800,
          lineHeight: 1.02,
          letterSpacing: '0.02em',
          color: theme.text,
          textTransform: 'uppercase',
          wordBreak: 'break-word',
          position: 'relative',
          zIndex: 1
        }}
      >
        {name}
      </span>
      <span
        style={{
          marginTop: 5,
          fontSize: Math.max(9, Math.round(size * 0.085)),
          fontWeight: 700,
          letterSpacing: '0.12em',
          color: theme.accent,
          textShadow: '0 1px 3px rgba(0,0,0,0.8)',
          position: 'relative',
          zIndex: 1
        }}
      >
        {theme.tagline}
      </span>
    </div>
  )
})
StationLogo.displayName = 'StationLogo'
