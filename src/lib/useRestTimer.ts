import { useCallback, useEffect, useState } from 'react'
import { cancelBeep, scheduleBeep } from './sound'

// Liczymy od zapisanej godziny końca, a nie odliczając sekundy,
// więc timer jest poprawny po przełączeniu aplikacji lub odświeżeniu.
interface Rest { endsAt: number; total: number }
const KEY = 'silownia.rest'

const load = (): Rest | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null }
}

export function useRestTimer() {
  const [rest, setRest] = useState<Rest | null>(load)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    if (!rest) return
    const id = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(id)
  }, [rest])

  const save = (r: Rest | null) => {
    if (r) localStorage.setItem(KEY, JSON.stringify(r))
    else localStorage.removeItem(KEY)
    setRest(r)
    setNow(Date.now())
  }

  const start = useCallback((sec: number) => {
    const r = { endsAt: Date.now() + sec * 1000, total: sec * 1000 }
    scheduleBeep(sec * 1000)
    save(r)
  }, [])

  const add = useCallback((sec: number) => {
    setRest((cur) => {
      if (!cur) return cur
      const r = { endsAt: Math.max(Date.now(), cur.endsAt) + sec * 1000, total: cur.total + sec * 1000 }
      localStorage.setItem(KEY, JSON.stringify(r))
      scheduleBeep(r.endsAt - Date.now())
      return r
    })
  }, [])

  const stop = useCallback(() => {
    cancelBeep()
    save(null)
  }, [])

  const remaining = rest ? rest.endsAt - now : 0
  return { active: !!rest, remaining, total: rest?.total ?? 0, start, add, stop }
}
