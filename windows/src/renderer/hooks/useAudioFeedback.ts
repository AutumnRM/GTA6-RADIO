import { useCallback, useEffect, useRef } from 'react'

export function useAudioFeedback(enabled: boolean, volume: number) {
  const ctxRef = useRef<AudioContext | null>(null)
  const bufferRef = useRef<AudioBuffer | null>(null)

  useEffect(() => {
    let cancelled = false
    async function loadSound() {
      try {
        const ctx = new AudioContext()
        ctxRef.current = ctx
        const res = await fetch('/assets/VI-radio-selection.wav')
        if (!res.ok) return
        const arr = await res.arrayBuffer()
        const decoded = await ctx.decodeAudioData(arr)
        if (!cancelled) bufferRef.current = decoded
      } catch {
        // Fallback synth beep handled in playTick
      }
    }
    loadSound()
    return () => {
      cancelled = true
      ctxRef.current?.close().catch(() => {})
    }
  }, [])

  return useCallback(
    (strong = false) => {
      if (!enabled) return
      const ctx = ctxRef.current
      if (!ctx) return
      if (ctx.state === 'suspended') {
        void ctx.resume()
      }
      const gainVal = Math.min(1, Math.max(0.05, volume * (strong ? 1.25 : 0.9)))
      if (bufferRef.current) {
        const src = ctx.createBufferSource()
        const gain = ctx.createGain()
        src.buffer = bufferRef.current
        gain.gain.value = gainVal
        src.connect(gain)
        gain.connect(ctx.destination)
        src.start(0)
        return
      }
      // Subtle short click fallback
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(strong ? 780 : 620, ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.045)
      gain.gain.setValueAtTime(gainVal * 0.25, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.055)
    },
    [enabled, volume]
  )
}
