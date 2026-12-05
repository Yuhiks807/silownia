import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import ProgressChart from '../components/ProgressChart'
import { db, type BodyField } from '../db'
import { fmtKg } from '../lib/format'
import type { Nav } from '../lib/nav'
import { loadMine, loadPartner, series } from '../lib/stats'
import { getPair } from '../sync'
import { t } from '../texts'

const FIELDS: BodyField[] = ['weightKg', 'waistCm', 'chestCm', 'hipsCm', 'armCm', 'thighCm']
const r1 = (x: number) => Math.round(x * 10) / 10
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: '2-digit' })

// Pomiary ciała: wykres wybranej wielkości i lista pomiarów. Dla partnera tylko podgląd.
export default function Body({ partner, nav }: { partner?: boolean; nav: Nav }) {
  const p = partner ? getPair().partner : null
  const [field, setField] = useState<BodyField>('weightKg')
  const ms = useLiveQuery(async () => {
    await db.partner.count()
    return (p ? await loadPartner(p.id) : await loadMine()).measurements
  }, [p?.id])
  if (!ms) return null
  const used = FIELDS.filter((f) => ms.some((m) => m[f] != null))
  const pts = series(ms, field)
  const unit = field === 'weightKg' ? t.kg : t.cm

  return (
    <main className="screen">
      <header className="topbar">
        <button className="back label" onClick={nav.back}><ChevronLeft size={20} />{t.back}</button>
        <span className="label">{p ? `${t.body} · ${p.name}` : t.body}</span>
      </header>
      <div className="scroll">
        {ms.length === 0 && <p className="empty label muted">{p ? t.nothingYet : t.noMeasurements}</p>}
        {used.length > 1 && (
          <div className="chips-row">
            {used.map((f) => <button key={f} className={`chip${f === field ? ' on' : ''}`} onClick={() => setField(f)}>{t.bodyFields[f]}</button>)}
          </div>
        )}
        {pts.length > 0 && (
          <div className="body-chart">
            <ProgressChart key={field} data={pts} unit={unit} round={r1} empty={t.chartNeedsTwoBody} />
          </div>
        )}
        <ul>
          {[...ms].reverse().map((m) => {
            const row = (
              <>
                <span className="label muted">{fmtDate(m.date)}</span>
                <span className="body-w">{m.weightKg != null ? <>{fmtKg(m.weightKg)}<small>kg</small></> : '–'}</span>
                <span className="label muted body-c">
                  {FIELDS.slice(1).filter((f) => m[f] != null).map((f) => `${t.bodyFields[f]} ${fmtKg(m[f]!)}`).join(' · ')}
                </span>
              </>
            )
            return (
              <li key={m.id}>
                {p ? <div className="body-row">{row}</div>
                  : <button className="body-row" onClick={() => nav.go({ name: 'measure', id: m.id })}>{row}</button>}
              </li>
            )
          })}
        </ul>
      </div>
      {!p && <div className="bottom"><button className="primary" onClick={() => nav.go({ name: 'measure' })}>{t.newMeasurement}</button></div>}
    </main>
  )
}
