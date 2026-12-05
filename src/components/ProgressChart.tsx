import { useEffect, useRef, useState } from 'react'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'
import { fmtKg } from '../lib/format'
import { t } from '../texts'

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const day = (ms: number) => new Date(ms).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })
const r05 = (x: number) => Math.round(x * 2) / 2

export interface Point { at: number; value: number; note?: string }

// Wykres jednej wielkości w czasie (np. szac. 1RM, masa ciała). Dotknięcie punktu pokazuje jego wartość nad wykresem.
export default function ProgressChart({ data, unit = 'kg', round = r05, empty = t.chartNeedsTwo }: { data: Point[]; unit?: string; round?: (x: number) => number; empty?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState<number | null>(null)
  const shown = data[idx ?? data.length - 1]

  useEffect(() => {
    const el = box.current
    if (!el || data.length < 2) return
    const text = css('--text'), muted = css('--muted'), line = css('--line'), accent = css('--accent'), bg = css('--bg')
    const font = `500 11px ${css('--mono')}`
    const xs = data.map((s) => s.at / 1000)
    const ys = data.map((s) => round(s.value))
    const lo = Math.min(...ys), hi = Math.max(...ys)
    const pad = Math.max(1, (hi - lo) * 0.15)
    const axis = { stroke: muted, font, grid: { stroke: line, width: 1 }, ticks: { show: false } }
    const opts: uPlot.Options = {
      width: el.clientWidth,
      height: 180,
      padding: [12, 8, 0, 0],
      legend: { show: false },
      cursor: {
        y: false,
        points: { size: 14, width: 2, stroke: accent, fill: bg },
        drag: { x: false, y: false, setScale: false },
      },
      scales: { x: { time: true }, y: { range: [Math.max(0, lo - pad), hi + pad] } },
      axes: [
        { ...axis, grid: { show: false }, space: 64, values: (_u, vals) => vals.map((v) => day(v * 1000)) },
        { ...axis, size: 40, space: 36, values: (_u, vals) => vals.map((v) => fmtKg(v)) },
      ],
      series: [{}, { stroke: text, width: 2, points: { size: 8, stroke: text, fill: text, width: 0 } }],
      hooks: { setCursor: [(u) => setIdx(u.cursor.idx ?? null)] },
    }
    const plot = new uPlot(opts, [xs, ys], el)
    const ro = new ResizeObserver(() => plot.setSize({ width: el.clientWidth, height: 180 }))
    ro.observe(el)
    return () => { ro.disconnect(); plot.destroy() }
  }, [data, round])

  if (!shown) return null
  return (
    <div className="chart">
      <div className="chart-read">
        <span className="chart-val">{fmtKg(round(shown.value))}<small>{unit}</small></span>
        <span className="label muted">{day(shown.at)}{shown.note ? ` · ${shown.note}` : ''}</span>
      </div>
      {data.length < 2 ? <p className="label muted hint">{empty}</p> : <div ref={box} className="chart-plot" />}
    </div>
  )
}
