import type { VIRadioAPI } from '../preload/index'

declare global {
  interface Window {
    viRadio: VIRadioAPI
  }
}

export {}
