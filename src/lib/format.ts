export const fmtKg = (kg: number) =>
  Number.isInteger(kg) ? String(kg) : kg.toFixed(2).replace(/0+$/, '').replace('.', ',')

export const parseKg = (s: string) => {
  const n = Number(s.replace(',', '.').replace(/[^\d.]/g, ''))
  return Number.isFinite(n) ? Math.max(0, Math.round(n * 4) / 4) : 0
}

export const fmtClock = (ms: number) => {
  const total = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

export const daysBetween = (a: number, b: number) =>
  Math.floor((new Date(b).setHours(0, 0, 0, 0) - new Date(a).setHours(0, 0, 0, 0)) / 864e5)

export const fmtDuration = (ms: number) => {
  const min = Math.max(0, Math.round(ms / 60000))
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
}

// Dystans w km z przecinkiem, np. 5,25.
export const fmtKm = (m: number) => {
  const km = Math.round(m / 10) / 100
  return km.toFixed(2).replace(/0$/, '').replace(/\.0$/, '').replace('.', ',')
}

// Czas biegu: 27:40 albo 1:05:12.
export const fmtRunTime = (s: number) => fmtClock(s * 1000)

// Tempo w min/km, np. 5:19.
export const fmtPace = (distanceM: number, durationS: number) => {
  if (distanceM <= 0 || durationS <= 0) return '–:––'
  const sec = Math.round(durationS / (distanceM / 1000))
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

// Czas wpisywany samymi cyframi jak na stoperze: 4530 -> 45:30, 13015 -> 1:30:15.
export const digitsToSeconds = (d: string) => {
  const x = d.replace(/\D/g, '').slice(-6).padStart(6, '0')
  return Number(x.slice(0, 2)) * 3600 + Number(x.slice(2, 4)) * 60 + Number(x.slice(4, 6))
}
export const secondsToDigits = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return `${h || ''}${h ? String(m).padStart(2, '0') : m || ''}${String(sec).padStart(2, '0')}`.replace(/^0+/, '')
}
export const fmtDigits = (d: string) => {
  const x = d.replace(/\D/g, '').replace(/^0+/, '').slice(-6)
  if (!x) return '0:00'
  const p = x.padStart(3, '0')
  const sec = p.slice(-2), rest = p.slice(0, -2)
  if (rest.length <= 2) return `${Number(rest)}:${sec}`
  return `${Number(rest.slice(0, -2))}:${rest.slice(-2)}:${sec}`
}

// Liczba z dokładnością do 0,1 (masa ciała, obwody). Pusty tekst = brak wartości.
export const parseDec = (s: string): number | null => {
  const n = Number(s.replace(',', '.').replace(/[^\d.]/g, ''))
  return s.trim() && Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null
}
