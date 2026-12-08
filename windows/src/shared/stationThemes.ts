export interface StationThemePalette {
  bgFrom: string
  bgTo: string
  accent: string
  text: string
  tagline: string
}

export const STATION_THEMES: Record<string, StationThemePalette> = {
  'flash-fm': { bgFrom: '#FF2E93', bgTo: '#FF9E2C', accent: '#FFF152', text: '#14081A', tagline: 'POP / SYNTH' },
  'vice-city-fm': { bgFrom: '#FF5E9C', bgTo: '#5E2BFF', accent: '#62F5FF', text: '#FFFFFF', tagline: '80S HITS' },
  'emotion-98-3': { bgFrom: '#E63946', bgTo: '#FF758F', accent: '#FFE5EC', text: '#FFFFFF', tagline: 'POWER BALLADS' },
  'v-rock': { bgFrom: '#1C1917', bgTo: '#7F1D1D', accent: '#FACC15', text: '#FFFFFF', tagline: 'ROCK / METAL' },
  'afrobank-fm': { bgFrom: '#065F46', bgTo: '#111827', accent: '#F59E0B', text: '#FFFFFF', tagline: 'AFROBEATS' },
  'back-country-radio': { bgFrom: '#78350F', bgTo: '#292524', accent: '#FBBF24', text: '#FEF3C7', tagline: 'COUNTRY' },
  'circoloco-records-radio': { bgFrom: '#991B1B', bgTo: '#09090B', accent: '#F87171', text: '#FFFFFF', tagline: 'HOUSE / TECHNO' },
  'cocoteo-fm': { bgFrom: '#DB2777', bgTo: '#0EA5E9', accent: '#FDE047', text: '#FFFFFF', tagline: 'LATIN / REGGAETON' },
  'dirty-south-classics': { bgFrom: '#27272A', bgTo: '#09090B', accent: '#E4E4E7', text: '#FFFFFF', tagline: 'SOUTHERN HIP-HOP' },
  'gloriana-blues-radio': { bgFrom: '#1D4ED8', bgTo: '#FACC15', accent: '#FFFFFF', text: '#0F172A', tagline: 'BLUES' },
  'honey-fm': { bgFrom: '#1C1917', bgTo: '#451A03', accent: '#F59E0B', text: '#FEF3C7', tagline: 'R&B / SOUL' },
  'kaleidoscope-fm': { bgFrom: '#7C3AED', bgTo: '#EC4899', accent: '#38BDF8', text: '#FFFFFF', tagline: 'PSYCH / INDIE' },
  'la-ola': { bgFrom: '#0284C7', bgTo: '#0D9488', accent: '#FEF08A', text: '#FFFFFF', tagline: 'TROPICAL / SALSA' },
  'leonida-jazz-radio': { bgFrom: '#1E293B', bgTo: '#334155', accent: '#FBBF24', text: '#F8FAFC', tagline: 'JAZZ' },
  'radio-on-u': { bgFrom: '#064E3B', bgTo: '#1F2937', accent: '#34D399', text: '#FFFFFF', tagline: 'DUB / REGGAE' },
  'stockyard-fm': { bgFrom: '#3F3F46', bgTo: '#18181B', accent: '#FB923C', text: '#FFFFFF', tagline: 'ALT / GARAGE' },
  'symphony-fm': { bgFrom: '#1E1B4B', bgTo: '#312E81', accent: '#E2E8F0', text: '#FFFFFF', tagline: 'CLASSICAL' },
  'the-chamber-106-6': { bgFrom: '#09090B', bgTo: '#3F1D38', accent: '#F43F5E', text: '#FFFFFF', tagline: 'UNDERGROUND RAP' },
  'the-sniper-of-la-perle': { bgFrom: '#14532D', bgTo: '#0F172A', accent: '#A3E635', text: '#FFFFFF', tagline: 'CARIBBEAN' },
  'the-vault-radio': { bgFrom: '#312E81', bgTo: '#0F172A', accent: '#38BDF8', text: '#FFFFFF', tagline: 'THROWBACKS' },
  'the-wipe': { bgFrom: '#0E7490', bgTo: '#1E293B', accent: '#67E8F9', text: '#FFFFFF', tagline: 'SURF / PUNK' },
  'thrillbilly-mud-club-radio': { bgFrom: '#713F12', bgTo: '#1C1917', accent: '#EF4444', text: '#FEF9C3', tagline: 'OUTLAW ROCK' },
  'vcrr': { bgFrom: '#9333EA', bgTo: '#1E1B4B', accent: '#F472B6', text: '#FFFFFF', tagline: 'VICE CITY RAP' },
  wktt: { bgFrom: '#7F1D1D', bgTo: '#1E3A8A', accent: '#FFFFFF', text: '#FFFFFF', tagline: 'TALK RADIO' },
  'worldwide-fm': { bgFrom: '#0F766E', bgTo: '#111827', accent: '#5EEAD4', text: '#FFFFFF', tagline: 'GLOBAL GROOVES' },
  'radio-mirror-park': { bgFrom: '#1B2328', bgTo: '#12171B', accent: '#E85C24', text: '#FFFFFF', tagline: 'GTA V · INDIE' },
  'non-stop-pop-fm': { bgFrom: '#F4EFE6', bgTo: '#E7E0D2', accent: '#E04338', text: '#141414', tagline: 'GTA V · POP' },
  'west-coast-classics': { bgFrom: '#191512', bgTo: '#0D0B09', accent: '#C6A34B', text: '#FFFFFF', tagline: 'GTA V · HIP-HOP' }
}

export function getStationTheme(stationId: string): StationThemePalette {
  return (
    STATION_THEMES[stationId] ?? {
      bgFrom: '#4B4B60',
      bgTo: '#1F1F29',
      accent: '#8CFAE2',
      text: '#FFFFFF',
      tagline: 'GTA VI RADIO'
    }
  )
}
