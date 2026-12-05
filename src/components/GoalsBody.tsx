import { Check, ChevronRight, Plus } from 'lucide-react'
import { fmtKg, fmtKm } from '../lib/format'
import type { Nav } from '../lib/nav'
import { e1rm } from '../lib/records'
import { goalState, latest, type DataSet } from '../lib/stats'
import type { Goal } from '../db'
import { t } from '../texts'

const r05 = (x: number) => Math.round(x * 2) / 2
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })

function title(g: Goal, ds: DataSet) {
  if (g.kind === 'lift') return { name: ds.exercises.get(g.exerciseId ?? '')?.name ?? '?', value: `${fmtKg(g.target)} × ${g.reps ?? 1}`, unit: '' }
  if (g.kind === 'run') return { name: t.goalKinds.run, value: fmtKm(g.target), unit: t.km }
  return { name: t.bodyWeight, value: fmtKg(g.target), unit: t.kg }
}

// Cele z paskiem postępu oraz skrót pomiarów ciała. Dla partnera bez edycji.
export default function GoalsBody({ ds, partner, nav }: { ds: DataSet; partner: boolean; nav: Nav }) {
  const w = latest(ds.measurements, 'weightKg')
  // Zmiana masy względem pomiaru sprzed co najmniej 4 tygodni (albo pierwszego).
  const before = w && [...ds.measurements].reverse().find((m) => m.weightKg != null && m.date <= w.at - 28 * 864e5)
    || ds.measurements.find((m) => m.weightKg != null)
  const delta = w && before && before.date < w.at ? w.value - before.weightKg! : null

  return (
    <>
      <h2 className="month label muted rec-head">
        <span>{t.goals}</span>
        {!partner && <button className="label accent with-icon add-goal" onClick={() => nav.go({ name: 'goal' })}><Plus size={14} />{t.addGoal}</button>}
      </h2>
      {ds.goals.length === 0 && <p className="label muted goal-empty">{partner ? t.partnerNoGoals : t.noGoals}</p>}
      <ul>
        {ds.goals.map((g) => {
          const st = goalState(g, ds)
          const tt = title(g, ds)
          const now = st.current === null ? t.goalNoData
            : g.kind === 'lift' ? t.goalLiftNow(st.detail ? `${fmtKg(st.detail.weightKg)} × ${st.detail.reps} (1RM ${fmtKg(r05(e1rm(st.detail)))})` : '–')
            : g.kind === 'run' ? t.goalRunNow(fmtKm(st.current))
            : t.goalBodyNow(fmtKg(st.current), fmtKg(g.start ?? st.current))
          const body = (
            <>
              <span className="goal-top">
                <span className="goal-name">{tt.name}</span>
                <span className={`goal-val${st.reached ? ' ok' : ''}`}>{tt.value}{tt.unit && <small>{tt.unit}</small>}</span>
              </span>
              <span className="goal-bar"><i className={st.reached ? 'ok' : ''} style={{ width: `${Math.round(st.progress * 100)}%` }} /></span>
              <span className="goal-meta label muted">
                {st.reached ? <span className="ok with-icon"><Check size={14} />{t.goalReached}</span> : <span>{Math.round(st.progress * 100)}%</span>}
                <span>{now}</span>
              </span>
            </>
          )
          return (
            <li key={g.id} className="goal">
              {partner ? <div className="goal-in">{body}</div> : <button className="goal-in" onClick={() => nav.go({ name: 'goal', id: g.id })}>{body}</button>}
            </li>
          )
        })}
      </ul>

      <h2 className="month label muted">{t.body}</h2>
      <button className="body-sum" onClick={() => nav.go({ name: 'body', partner })}>
        <span className="body-sum-main">
          <span className="label muted">{t.bodyWeight}</span>
          {w ? <span className="stat">{fmtKg(w.value)}<small>kg</small></span> : <span className="label muted">{partner ? t.nothingYet : t.noMeasurements}</span>}
          {w && <span className="label muted">{fmtDate(w.at)}{delta !== null && before ? ` · ${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${fmtKg(Math.abs(Math.round(delta * 10) / 10))} kg ${t.sinceDays(fmtDate(before.date))}` : ''}</span>}
        </span>
        <ChevronRight size={22} className="muted" />
      </button>
    </>
  )
}
