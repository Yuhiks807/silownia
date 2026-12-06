// Wszystkie pomocniki dat w jednym miejscu (czas lokalny telefonu).

// Północ dnia, w którym jest `ms`.
export const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)

// Wartość do <input type="date">: RRRR-MM-DD.
export const toInput = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Krótka data: „6 gru”. Z rokiem: „6 gru 26”.
export const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })
export const fmtDateYear = (ms: number) => new Date(ms).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: '2-digit' })

// Ile pełnych dni kalendarzowych minęło od `a` do `b`.
export const daysBetween = (a: number, b: number) => Math.round((startOfDay(b) - startOfDay(a)) / 864e5)

// Poniedziałek 00:00 tygodnia, w którym jest `ms`.
export function weekStart(ms: number) {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

export const addWeeks = (ms: number, n: number) => { const d = new Date(ms); d.setDate(d.getDate() + n * 7); return d.getTime() }
