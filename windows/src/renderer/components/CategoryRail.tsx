import React from 'react'
import { CATEGORY_ORDER, categoryLabel } from '../../shared/navigation'
import type { VIRadioCategory } from '../../shared/types'

interface CategoryRailProps {
  active: VIRadioCategory
  rowHeight: number
  onSelect: (category: VIRadioCategory) => void
}

export const CategoryRail: React.FC<CategoryRailProps> = ({ active, rowHeight, onSelect }) => {
  const markerSize = 36
  const activeIdx = CATEGORY_ORDER.indexOf(active)
  const badgeOffset = (activeIdx - 1) * rowHeight

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        paddingRight: markerSize + 10
      }}
    >
      {CATEGORY_ORDER.map((cat) => {
        const isSelected = cat === active
        return (
          <button
            key={cat}
            type="button"
            className="vi-btn-plain vi-outlined"
            onClick={() => onSelect(cat)}
            style={{
              height: rowHeight,
              display: 'flex',
              alignItems: 'center',
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
              color: isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.82)',
              transition: 'color 160ms ease'
            }}
          >
            {categoryLabel(cat)}
          </button>
        )
      })}

      {/* Vertical track + endpoints + animated (R) badge */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: markerSize,
          height: rowHeight * 3,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none'
        }}
      >
        <div
          style={{
            position: 'absolute',
            width: 4,
            height: rowHeight * 2,
            borderRadius: 999,
            background: 'rgba(255,255,255,0.68)',
            boxShadow: '0 0 3px rgba(0,0,0,0.65)'
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center'
          }}
        >
          {CATEGORY_ORDER.map((cat) => (
            <div
              key={cat}
              style={{
                height: rowHeight,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <div
                style={{
                  width: 17,
                  height: 17,
                  borderRadius: '50%',
                  background: '#FFFFFF',
                  border: '2.25px solid rgba(0,0,0,0.6)'
                }}
              />
            </div>
          ))}
        </div>

        {/* Active circular (R) marker */}
        <div
          style={{
            position: 'relative',
            zIndex: 2,
            width: markerSize,
            height: markerSize,
            borderRadius: '50%',
            background: '#FFFFFF',
            border: '2.25px solid #000000',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#000000',
            transform: `translateY(${badgeOffset}px)`,
            transition: 'transform 160ms ease-out',
            boxShadow: '0 2px 8px rgba(0,0,0,0.45)'
          }}
        >
          <span style={{ fontSize: 6, lineHeight: 1, marginBottom: -2 }}>▲</span>
          <span
            style={{
              fontFamily: 'var(--vi-font-ui)',
              fontSize: 16,
              fontWeight: 900,
              lineHeight: 1
            }}
          >
            R
          </span>
          <span style={{ fontSize: 6, lineHeight: 1, marginTop: -2 }}>▼</span>
        </div>
      </div>
    </div>
  )
}
