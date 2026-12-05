import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { muscleLabel } from '../exercises'
import { addWeeks, weeklyVolume, weekStart, type DataSet } from '../lib/stats'
import { t } from '../texts'

const fmtSets = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','))
const range = (from: number) => {
  const to = addWeeks(from, 1) - 1
  const f = (ms: number) => new Date(ms).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })
  return `${f(from)} – ${f(to)}`
}

// Serie na partię mięśniową w wybranym tygodniu, jako poziome paski.
export default function WeekVolume({ ds }: { ds: DataSet }) {
  const now = weekStart(Date.now())
  const [from, setFrom] = useState(now)
  const rows = weeklyVolume(ds, from)
  const max = Math.max(10, ...rows.map((r) => r.sets))
  const total = rows.reduce((s, r) => s + r.sets, 0)
  const label = from === now ? t.thisWeek : from === addWeeks(now, -1) ? t.lastWeek : range(from)

  return (
    <section className="vol">
      <div className="vol-head">
        <button className="icon-btn" aria-label={t.prevWeek} onClick={() => setFrom(addWeeks(from, -1))}><ChevronLeft size={22} /></button>
        <div className="vol-title">
          <span className="label">{label}</span>
          <span className="label muted">{t.setsPerMuscle}</span>
        </div>
        <button className="icon-btn" aria-label={t.nextWeek} disabled={from >= now} onClick={() => setFrom(addWeeks(from, 1))}><ChevronRight size={22} /></button>
      </div>
      {rows.length === 0 ? <p className="label muted vol-empty">{t.noSetsThisWeek}</p> : (
        <ul className="vol-list">
          {rows.map((r) => (
            <li key={r.muscle}>
              <span className="vol-name">{muscleLabel(r.muscle)}</span>
              <span className="vol-bar"><i style={{ width: `${(r.sets / max) * 100}%` }} /></span>
              <span className="vol-n">{fmtSets(r.sets)}</span>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && <p className="label muted hint vol-foot">{t.volumeHint(fmtSets(total))}</p>}
    </section>
  )
}
