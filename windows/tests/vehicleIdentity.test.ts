import { describe, expect, it } from 'vitest'
import { resolveVehicleIdentity } from '../src/shared/vehicleIdentity'

describe('resolveVehicleIdentity', () => {
  it('shows REGISTERED TO NAME in ownership row by default', () => {
    const res = resolveVehicleIdentity({
      deviceBrand: 'ASUS',
      deviceModel: "ROG Zephyrus G16 24'",
      ownershipPreset: 'registeredTo',
      ownershipText: 'Alan',
      ownershipDisplayMode: 'ownership'
    })
    expect(res).toEqual({
      brand: 'ASUS',
      model: "ROG Zephyrus G16 24'",
      ownership: 'REGISTERED TO ALAN'
    })
  })

  it('prefixes device model with owner name and shows REGISTERED in devicePrefix mode', () => {
    const res = resolveVehicleIdentity({
      deviceBrand: 'ASUS',
      deviceModel: "ROG Zephyrus G16 24'",
      ownershipPreset: 'registeredTo',
      ownershipText: 'Alan',
      ownershipDisplayMode: 'devicePrefix'
    })
    expect(res).toEqual({
      brand: 'ASUS',
      model: "Alan's ROG Zephyrus G16 24'",
      ownership: 'REGISTERED'
    })
  })

  it('falls back cleanly when owner name is empty', () => {
    const res = resolveVehicleIdentity({
      deviceBrand: 'ASUS',
      deviceModel: "ROG Zephyrus G16 24'",
      ownershipPreset: 'registeredTo',
      ownershipText: '   ',
      ownershipDisplayMode: 'devicePrefix'
    })
    expect(res).toEqual({
      brand: 'ASUS',
      model: "ROG Zephyrus G16 24'",
      ownership: 'REGISTERED'
    })
  })

  it('does not prefix device model for non-registeredTo presets', () => {
    const res = resolveVehicleIdentity({
      deviceBrand: 'ASUS',
      deviceModel: "ROG Zephyrus G16 24'",
      ownershipPreset: 'stolen',
      ownershipText: 'Alan',
      ownershipDisplayMode: 'devicePrefix'
    })
    expect(res).toEqual({
      brand: 'ASUS',
      model: "ROG Zephyrus G16 24'",
      ownership: 'STOLEN'
    })
  })
})
