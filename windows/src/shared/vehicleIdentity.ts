import type { AppSettings } from './types'

export interface ResolvedVehicleIdentity {
  brand: string
  model: string
  ownership: string
}

export function resolveVehicleIdentity(
  settings: Pick<
    AppSettings,
    'deviceBrand' | 'deviceModel' | 'ownershipPreset' | 'ownershipText' | 'ownershipDisplayMode'
  >
): ResolvedVehicleIdentity {
  const brand = settings.deviceBrand
  const baseModel = settings.deviceModel
  const ownerName = (settings.ownershipText || '').trim()
  const useDevicePrefix =
    settings.ownershipPreset === 'registeredTo' &&
    settings.ownershipDisplayMode === 'devicePrefix'

  const model = useDevicePrefix && ownerName ? `${ownerName}'s ${baseModel}` : baseModel

  let ownership: string
  switch (settings.ownershipPreset) {
    case 'registeredTo':
      ownership = useDevicePrefix
        ? 'REGISTERED'
        : ownerName
          ? `REGISTERED TO ${ownerName.toUpperCase()}`
          : 'REGISTERED'
      break
    case 'stolen':
      ownership = 'STOLEN'
      break
    case 'unknown':
      ownership = 'UNKNOWN'
      break
    case 'rented':
      ownership = 'RENTED'
      break
    case 'custom':
      ownership = ownerName.toUpperCase() || 'REGISTERED'
      break
    case 'registered':
    default:
      ownership = 'REGISTERED'
      break
  }

  return { brand, model, ownership }
}
