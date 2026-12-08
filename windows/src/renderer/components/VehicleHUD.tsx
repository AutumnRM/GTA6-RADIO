import React from 'react'
import {
  ArrowLeftRight,
  Car,
  Cpu,
  Gauge,
  HelpCircle,
  KeyRound,
  Radio,
  ShieldAlert,
  Speaker,
  Volume2
} from 'lucide-react'
import type {
  ActivePlaybackMode,
  BrandLogoId,
  OwnershipPreset,
  VehicleHUDTelemetry,
  VehicleRadioStatus
} from '../../shared/types'

interface VehicleHUDProps {
  telemetry: VehicleHUDTelemetry
  playback: ActivePlaybackMode
  radioStatus: VehicleRadioStatus
  position: number
  width: number
  onAdvance: () => void
  onSelectPage: (page: number) => void
  onCycleAudioOutput: () => void
}

const ROG_EYE_PATH =
  'M21.3906 5.5833c-1.3467.0115-3.4338.19541-5.9375.97657-1.6024.49851-3.916 2.74203-8.22459 6.90823-.56973.3204-2.67017-.8912-3.88085-1.461 0 0 1.9929 3.1699 2.70507 4.0957 1.06825 1.46 3.02735 2.3145 3.02735 2.3145-.17804-.1781-1.53019-1.6029-1.92188-2.4219-.24926-.3917.03418-.9624 1.95703-2.3867C10.86 12.3268 17.0569 7.09358 23.0391 5.66924c0 0-.601-.09488-1.6485-.08593V5.5833ZM24 7.7708c-2.0653.21366-4.06.81878-5.9473 1.70899C14.2783 11.2602 7.9043 15.8177 7.9043 15.8177c.28486.178.5706.3556.85546.498 3.06234 1.3531 7.58484 2.1716 8.43944 1.8867 2.3858-.7833 5.056-5.8026 5.875-8.1172 0 0-2.4933.9968-5.0215 2.1719-2.1009.9971-4.414 2.1368-4.414 2.1368l5.875-1.7813s-1.5676 3.7036-3.6328 4.1309c-2.0653.4273-5.6973-1.0332-5.6973-1.0332.2849-.2493 4.1302-3.0629 13.1035-6.73051.3917-.28487.6417-.74608.7129-1.20898V7.7708ZM0 11.2942c.35608.9615.8194 1.8525 1.35352 2.7071.64094.819 3.27477 1.4952 3.63086 1.5664C3.34638 14.4282 0 11.2942 0 11.2942Z'

const APPLE_PATH =
  'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701'

const ASUS_PATH =
  'M23.904 10.788V9.522h-4.656c-.972 0-1.41.6-1.482 1.182v.018-1.2h-1.368v1.266h1.362zm-6.144.456l-1.368-.078v1.458c0 .456-.228.594-1.02.594H14.28c-.654 0-.93-.186-.93-.594v-1.596l-1.386-.102v1.812h-.03c-.078-.528-.276-1.14-1.596-1.23L6 11.22c0 .666.474 1.062 1.218 1.14l3.024.306c.24.018.414.09.414.288 0 .216-.18.24-.456.24H5.946V11.22l-1.386-.09v3.348h5.646c1.26 0 1.662-.654 1.722-1.2h.03c.156.864.912 1.2 2.19 1.2h1.41c1.494 0 2.202-.456 2.202-1.524zm4.398.258l-4.338-.258c0 .666.438 1.11 1.182 1.17l3.09.24c.24.018.384.078.384.276 0 .186-.168.258-.516.258h-4.212v1.29h4.302c1.356 0 1.95-.474 1.95-1.554 0-.972-.534-1.338-1.842-1.422zm-10.194-1.98h1.386v1.266h-1.386zM3.798 11.07l-1.506-.15L0 14.478h1.686zm7.914-1.548h-4.23c-.984 0-1.416.612-1.518 1.2v-1.2H3.618c-.33 0-.486.102-.642.33l-.648.936h9.384Z'

function renderBrandWatermark(logo: BrandLogoId, size: number) {
  if (logo === 'rog') {
    return (
      <svg viewBox="0 0 24 24" width={size * 1.45} height={size * 1.45} fill="currentColor">
        <path d={ROG_EYE_PATH} />
      </svg>
    )
  }
  if (logo === 'apple') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
        <path d={APPLE_PATH} />
      </svg>
    )
  }
  if (logo === 'asus') {
    return (
      <svg viewBox="0 0 24 24" width={size * 1.5} height={size * 1.5} fill="currentColor">
        <path d={ASUS_PATH} />
      </svg>
    )
  }
  return <Cpu size={size} />
}

function ownershipVisual(preset: OwnershipPreset, iconSize: number) {
  switch (preset) {
    case 'stolen':
      return {
        color: '#F16B6B',
        icon: <ShieldAlert size={iconSize} color="#F16B6B" strokeWidth={2.4} />
      }
    case 'unknown':
      return {
        color: '#F3D36B',
        icon: <HelpCircle size={iconSize} color="#F3D36B" strokeWidth={2.4} />
      }
    case 'rented':
      return {
        color: '#EEEEEE',
        icon: <KeyRound size={iconSize} color="#EEEEEE" strokeWidth={2.3} />
      }
    default:
      return {
        color: '#FFFFFF',
        icon: <Car size={iconSize} color="#8CFAE2" strokeWidth={2.4} />
      }
  }
}

function statusColor(status: VehicleRadioStatus): string {
  switch (status) {
    case 'PLAYING':
      return '#8CFAE2'
    case 'TUNING':
    case 'BUFFERING':
      return '#F3D36B'
    case 'PAUSED':
      return '#EEEEEE'
    case 'OFF':
      return '#BBBBBB'
    case 'NO SIGNAL':
      return '#F16B6B'
  }
}

function loadColor(val: number | null): string {
  if (val === null) return '#EEEEEE'
  if (val < 60) return '#8CE3A3'
  if (val < 85) return '#F3D36B'
  return '#F16B6B'
}

function pctText(val: number | null): string {
  return val === null ? 'N/A' : `${Math.round(val)}%`
}

function formatVram(usedMb: number | null, totalMb: number | null): string {
  if (usedMb === null || totalMb === null || totalMb <= 0) return 'N/A'
  return `${(usedMb / 1024).toFixed(1)} / ${(totalMb / 1024).toFixed(1)} GB`
}

export const VehicleHUD: React.FC<VehicleHUDProps> = ({
  telemetry,
  playback,
  radioStatus,
  position,
  width,
  onAdvance,
  onSelectPage,
  onCycleAudioOutput
}) => {
  const page = ((position % 3) + 3) % 3
  const scale = width / 390
  // Generous heights so BarlowCondensed descenders ('g', 'p', 'y') never clip!
  const panelHeights = [122, 316, 250]
  const currentHeight = Math.round(panelHeights[page] * scale)

  const renderPanelHeader = (
    subtitle: string,
    title: string,
    watermark: React.ReactNode
  ) => (
    <div
      style={{
        position: 'relative',
        height: Math.round(70 * scale),
        background: 'rgba(66, 67, 86, 0.9)',
        padding: `${Math.round(6 * scale)}px ${Math.round(12 * scale)}px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        overflow: 'hidden',
        borderBottom: '1px solid rgba(255,255,255,0.16)'
      }}
    >
      <div
        style={{
          fontSize: Math.round(18 * scale),
          color: 'var(--vi-subtitle)',
          lineHeight: 1.24,
          paddingBottom: Math.round(1 * scale),
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          position: 'relative',
          zIndex: 1
        }}
      >
        {subtitle}
      </div>
      <div
        style={{
          fontSize: Math.round(25 * scale),
          fontWeight: 700,
          color: '#FFFFFF',
          lineHeight: 1.22,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          position: 'relative',
          zIndex: 1
        }}
      >
        {title}
      </div>
      <div
        style={{
          position: 'absolute',
          right: Math.round(12 * scale),
          top: '50%',
          transform: 'translateY(-50%)',
          color: 'rgba(205, 210, 232, 0.24)',
          pointerEvents: 'none',
          display: 'flex',
          alignItems: 'center'
        }}
      >
        {watermark}
      </div>
    </div>
  )

  const renderRow = (
    label: string,
    value: string,
    color = '#FFFFFF',
    icon?: React.ReactNode,
    withDivider = false,
    onClick?: () => void
  ) => {
    const content = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: Math.round(8 * scale),
          fontSize: Math.round(18.5 * scale),
          fontWeight: 700,
          lineHeight: 1.26,
          padding: `${Math.round(3 * scale)}px 0`,
          borderBottom: withDivider ? '1px solid rgba(255,255,255,0.18)' : 'none',
          width: '100%'
        }}
      >
        <span className="vi-outlined-sm" style={{ flexShrink: 0, color: '#FFFFFF' }}>
          {label}
        </span>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: Math.round(5 * scale),
            minWidth: 0
          }}
        >
          <span
            className="vi-outlined-sm"
            style={{
              color,
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {value}
          </span>
          {icon}
        </div>
      </div>
    )

    if (onClick) {
      return (
        <button
          type="button"
          className="vi-btn-plain"
          onClick={onClick}
          title="点击切换播放设备（或按 D 键）"
          style={{ width: '100%', textAlign: 'left' }}
        >
          {content}
        </button>
      )
    }
    return content
  }

  const renderMeter = (
    label: string,
    value: number | null,
    color: string,
    valueText?: string,
    withDivider = false
  ) => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: Math.round(3 * scale),
        paddingBottom: withDivider ? Math.round(5 * scale) : 0,
        borderBottom: withDivider ? '1px solid rgba(255,255,255,0.16)' : 'none'
      }}
    >
      {renderRow(label, valueText ?? pctText(value), color)}
      <div
        style={{
          width: '100%',
          height: Math.max(4, Math.round(5.5 * scale)),
          background: 'rgba(28, 28, 34, 0.62)',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            width: `${Math.min(100, Math.max(0, value ?? 0))}%`,
            height: '100%',
            background: color,
            transition: 'width 280ms ease-out, background 280ms ease-out'
          }}
        />
      </div>
    </div>
  )

  const ownVis = ownershipVisual(telemetry.ownershipPreset || 'registered', Math.round(16 * scale))

  const cpuValueText =
    telemetry.cpu !== null
      ? telemetry.cpuTempC !== null
        ? `${Math.round(telemetry.cpu)}% · ${Math.round(telemetry.cpuTempC)}°C`
        : `${Math.round(telemetry.cpu)}%`
      : 'N/A'

  const gpuValueText =
    telemetry.gpu?.load !== null && telemetry.gpu?.load !== undefined
      ? telemetry.gpu.tempC !== null
        ? `${Math.round(telemetry.gpu.load)}% · ${Math.round(telemetry.gpu.tempC)}°C`
        : `${Math.round(telemetry.gpu.load)}%`
      : 'N/A'

  const sourceLabel =
    playback.kind === 'gtaRadio'
      ? playback.sourceEngine === 'youtube'
        ? 'YOUTUBE'
        : 'BILIBILI DASH'
      : playback.kind === 'appleMusic'
        ? 'APPLE MUSIC'
        : 'STANDBY'

  const streamFormatLabel =
    playback.kind === 'gtaRadio'
      ? playback.sourceEngine === 'youtube'
        ? 'HD STREAM'
        : playback.bitrateKbps
          ? `${playback.bitrateKbps} kbps AAC`
          : 'DASH AAC'
      : playback.kind === 'appleMusic'
        ? 'NATIVE LOSSLESS'
        : 'N/A'

  const pages = [
    // Page 0: Device Information + ROG Brand Logo Watermark + Configurable Ownership
    <div key="p0" style={{ width }}>
      {renderPanelHeader(
        telemetry.brand || 'ASUS',
        telemetry.model || "ROG Zephyrus G16 24'",
        renderBrandWatermark(telemetry.brandLogo || 'rog', Math.round(42 * scale))
      )}
      <div
        style={{
          height: Math.round(52 * scale),
          background: 'rgba(116, 114, 108, 0.86)',
          padding: `0 ${Math.round(12 * scale)}px`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center'
        }}
      >
        {renderRow('Ownership', telemetry.ownership || 'REGISTERED', ownVis.color, ownVis.icon)}
      </div>
    </div>,

    // Page 1: Hardware Diagnostics (Battery, CPU+Temp, GPU+Temp, Memory, VRAM)
    <div key="p1" style={{ width }}>
      {renderPanelHeader(
        'Diagnostics',
        'System Hardware',
        <Gauge size={Math.round(44 * scale)} />
      )}
      <div
        style={{
          height: Math.round(246 * scale),
          background: 'rgba(116, 114, 108, 0.86)',
          padding: `${Math.round(6 * scale)}px ${Math.round(12 * scale)}px`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: Math.round(4 * scale)
        }}
      >
        {telemetry.fuel.kind === 'battery'
          ? renderMeter(
              'Battery Level',
              telemetry.fuel.percent,
              (telemetry.fuel.percent ?? 100) < 20 ? '#F16B6B' : '#EEEEEE',
              telemetry.fuel.charging
                ? `${pctText(telemetry.fuel.percent)} ⚡`
                : pctText(telemetry.fuel.percent),
              true
            )
          : telemetry.fuel.kind === 'acPower'
            ? renderMeter('Battery Level', 100, '#EEEEEE', 'AC POWER', true)
            : renderMeter('Battery Level', null, '#EEEEEE', undefined, true)}

        {renderMeter('CPU Load', telemetry.cpu, loadColor(telemetry.cpu), cpuValueText, true)}

        {renderMeter(
          'GPU Load',
          telemetry.gpu?.load ?? null,
          loadColor(telemetry.gpu?.load ?? null),
          gpuValueText,
          true
        )}

        {renderMeter('Memory', telemetry.memory, loadColor(telemetry.memory), undefined, true)}

        {renderMeter(
          'VRAM',
          telemetry.gpu?.vramPercent ?? null,
          loadColor(telemetry.gpu?.vramPercent ?? null),
          formatVram(telemetry.gpu?.vramUsedMb ?? null, telemetry.gpu?.vramTotalMb ?? null),
          false
        )}
      </div>
    </div>,

    // Page 2: Infotainment / Sound System (with clickable Output Device switcher + extra audio details)
    <div key="p2" style={{ width }}>
      {renderPanelHeader('Infotainment', 'Sound System', <Speaker size={Math.round(44 * scale)} />)}
      <div
        style={{
          height: Math.round(180 * scale),
          background: 'rgba(116, 114, 108, 0.86)',
          padding: `${Math.round(4 * scale)}px ${Math.round(12 * scale)}px`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center'
        }}
      >
        {renderRow(
          'Output',
          telemetry.audio.name || 'N/A',
          '#8CFAE2',
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              padding: `1px ${Math.round(5 * scale)}px`,
              background: 'rgba(20,22,30,0.6)',
              borderRadius: 3,
              fontSize: Math.round(11 * scale),
              color: '#8CFAE2',
              flexShrink: 0
            }}
          >
            <ArrowLeftRight size={Math.round(11 * scale)} />
            D
          </span>,
          true,
          onCycleAudioOutput
        )}
        {renderRow(
          'Volume',
          telemetry.audio.muted ? 'MUTED (0%)' : pctText(telemetry.audio.volume),
          telemetry.audio.muted ? '#F3D36B' : '#FFFFFF',
          undefined,
          true
        )}
        {renderRow(
          'Sample Rate',
          telemetry.audio.sampleRate
            ? `${telemetry.audio.sampleRate.toLocaleString('en-US')} Hz`
            : 'N/A',
          '#FFFFFF',
          undefined,
          true
        )}
        {renderRow('Source', sourceLabel, '#FFFFFF', undefined, true)}
        {renderRow('Stream', streamFormatLabel, 'rgba(255,255,255,0.9)', undefined, true)}
        {renderRow(
          'Radio Status',
          radioStatus,
          statusColor(radioStatus),
          radioStatus === 'PLAYING' ? (
            <Radio size={Math.round(14 * scale)} color={statusColor(radioStatus)} />
          ) : (
            <Volume2 size={Math.round(14 * scale)} color={statusColor(radioStatus)} />
          ),
          false
        )}
      </div>
    </div>
  ]

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: Math.round(6 * scale)
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top 3 dots + SPACE keycap */}
      <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(6 * scale) }}>
        {[0, 1, 2].map((idx) => (
          <button
            key={idx}
            type="button"
            className="vi-btn-plain"
            onClick={() => onSelectPage(idx)}
            aria-label={`Vehicle HUD page ${idx + 1}`}
            style={{
              width: Math.round(14 * scale),
              height: Math.round(22 * scale),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <div
              style={{
                width: Math.round(11 * scale),
                height: Math.round(11 * scale),
                borderRadius: '50%',
                background: '#FFFFFF',
                border: `${Math.max(1, scale)}px solid rgba(0,0,0,0.78)`,
                transform: page === idx ? 'scale(1)' : 'scale(0.65)',
                opacity: page === idx ? 1 : 0.72,
                transition: 'transform 220ms ease, opacity 220ms ease'
              }}
            />
          </button>
        ))}

        <button
          type="button"
          className="vi-btn-plain"
          onClick={onAdvance}
          title="Cycle HUD page (Space)"
          style={{
            marginLeft: Math.round(4 * scale),
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center'
          }}
        >
          <span
            className="vi-outlined-sm"
            style={{ fontSize: Math.max(7, Math.round(7 * scale)), lineHeight: 1, marginBottom: 1 }}
          >
            ▼
          </span>
          <div
            style={{
              padding: `0 ${Math.round(8 * scale)}px`,
              height: Math.round(20 * scale),
              background: '#FFFFFF',
              border: `${Math.max(1.2, 1.3 * scale)}px solid #000000`,
              borderRadius: Math.round(3 * scale),
              color: '#000000',
              fontFamily: 'var(--vi-font-ui)',
              fontSize: Math.round(11 * scale),
              fontWeight: 900,
              letterSpacing: '0.04em',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1
            }}
          >
            SPACE
          </div>
        </button>
      </div>

      {/* Clipped sliding 3-page aperture */}
      <div
        style={{
          position: 'relative',
          width,
          height: currentHeight,
          overflow: 'hidden',
          transition: 'height 240ms cubic-bezier(0.22, 1, 0.36, 1)',
          boxShadow: '0 8px 26px rgba(0,0,0,0.42)'
        }}
      >
        {pages.map((pageNode, idx) => {
          const raw = idx - position
          const offset = raw - 3 * Math.floor((raw + 1.5) / 3)
          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: 0,
                bottom: 0,
                width,
                transform: `translate3d(${Math.round(offset * width)}px, 0, 0)`,
                opacity: page === idx ? 1 : 0.6,
                transition:
                  'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease'
              }}
            >
              {pageNode}
            </div>
          )
        })}
      </div>
    </div>
  )
}
