import { useLiveQuery } from 'dexie-react-hooks'
import { Footprints, Trophy } from 'lucide-react'
import TabBar from '../components/TabBar'
import { db } from '../db'
import { fmtDuration, fmtKg, fmtKm, fmtPace, fmtRunTime } from '../lib/format'
import type { Nav } from '../lib/nav'
import { liveSets, prSetIds } from '../lib/records'
import { t } from '../texts'

export default function History({ nav }: { nav: Nav }) {
  const rows = useLiveQuery(async () => {
    const ws = (await db.workouts.orderBy('startedAt').reverse().toArray()).filter((w) => w.finishedAt && !w.deletedAt)
    const all = await liveSets()
    const days = new Map((await db.planDays.toArray()).map((d) => [d.id, d.name]))
    const gym = ws.map((w) => {
      const sets = all.filter((s) => s.workoutId === w.id)
      return {
        kind: 'gym' as const,
        at: w.startedAt,
        w,
        name: (w.planDayId && days.get(w.planDayId)) || t.freeWorkout,
        sets: sets.length,
        tonnage: sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0),
        prs: prSetIds(all, sets, w.id, w.startedAt).size,
      }
    })
    const runs = (await db.runs.toArray()).filter((r) => !r.deletedAt).map((r) => ({
      kind: 'run' as const, at: r.date, r, name: (r.planDayId && days.get(r.planDayId)) || t.run,
    }))
    return [...gym, ...runs].sort((a, b) => b.at - a.at)
  }, [])

  let lastMonth = ''
  return (
    <main className="screen">
      <header className="topbar"><span className="label">{t.tabHistory}</span></header>
      <div className="scroll">
        {rows?.length === 0 && <p className="empty label muted">{t.noHistory}</p>}
        <ul>
          {rows?.map((row) => {
            const d = new Date(row.at)
            const month = d.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })
            const header = month !== lastMonth ? month : null
            lastMonth = month
            return (
              <li key={row.kind === 'gym' ? row.w.id : row.r.id}>
                {header && <h2 className="month label muted">{header}</h2>}
                {row.kind === 'run' ? (
                <button className="hist-row" onClick={() => nav.go({ name: 'run', id: row.r.id })}>
                  <span className="hist-date">
                    <span className="hist-day">{String(d.getDate()).padStart(2, '0')}</span>
                    <span className="label muted">{d.toLocaleDateString('pl-PL', { weekday: 'short' })}</span>
                  </span>
                  <span className="hist-main">
                    <span className="hist-name">{row.name} <span className="muted">{fmtKm(row.r.distanceM)} km</span></span>
                    <span className="label muted">{fmtRunTime(row.r.durationS)} · {fmtPace(row.r.distanceM, row.r.durationS)} /km</span>
                  </span>
                  <Footprints className="muted" size={20} />
                </button>
                ) : (
                <button className="hist-row" onClick={() => nav.go({ name: 'workout', id: row.w.id })}>
                  <span className="hist-date">
                    <span className="hist-day">{String(d.getDate()).padStart(2, '0')}</span>
                    <span className="label muted">{d.toLocaleDateString('pl-PL', { weekday: 'short' })}</span>
                  </span>
                  <span className="hist-main">
                    <span className="hist-name">{row.name}</span>
                    <span className="label muted">
                      {fmtDuration((row.w.finishedAt ?? row.w.startedAt) - row.w.startedAt)} · {row.sets} {t.sets.toLowerCase()} · {fmtKg(Math.round(row.tonnage))} kg
                    </span>
                  </span>
                  {row.prs > 0 && <span className="pr-badge"><Trophy size={14} />{row.prs}</span>}
                </button>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      <TabBar current="history" nav={nav} />
    </main>
  )
}
