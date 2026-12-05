// Pisk na koniec przerwy. Safari na iPhonie pozwala grać dźwięk dopiero
// po tapnięciu, dlatego unlock() wołamy przy każdym zapisie serii.
let ctx: AudioContext | null = null
let scheduled: OscillatorNode[] = []

export function unlock() {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}

// Planujemy pisk z wyprzedzeniem w zegarze audio, żeby zabrzmiał
// punktualnie, nawet gdy przeglądarka spowalnia JavaScript.
export function scheduleBeep(inMs: number) {
  cancelBeep()
  if (!ctx) return
  const at = ctx.currentTime + Math.max(0, inMs) / 1000
  for (const [i, f] of [880, 880, 1320].entries()) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.value = f
    const t0 = at + i * 0.22
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (i === 2 ? 0.4 : 0.15))
    osc.connect(gain).connect(ctx.destination)
    osc.start(t0)
    osc.stop(t0 + 0.45)
    scheduled.push(osc)
  }
}

export function cancelBeep() {
  for (const o of scheduled) {
    try { o.stop() } catch { /* już zatrzymany */ }
  }
  scheduled = []
}
