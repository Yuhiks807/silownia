import { useLiveQuery } from 'dexie-react-hooks'
import { Trophy } from 'lucide-react'
import TabBar from '../components/TabBar'
import { db } from '../db'
import { fmtDuration, fmtKg } from '../lib/format'
import type { Nav } from '../lib/nav'
import { liveSets, prSetIds } from '../lib/records'
import { t } from '../texts'

export default function History({ nav }: { nav: Nav }) {
  const rows = useLiveQuery(async () => {
    const ws = (await db.workouts.orderBy('startedAt').reverse().toArray()).filter((w) => w.finishedAt && !w.deletedAt)
    const all = await liveSets()
    const days = new Map((await db.planDays.toArray()).map((d) => [d.id, d.name]))
    return ws.map((w) => {
      const sets = all.filter((s) => s.workoutId === w.id)
      return {
        w,
        name: (w.planDayId && days.get(w.planDayId)) || t.freeWorkout,
        sets: sets.length,
        tonnage: sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0),
        prs: prSetIds(all, sets, w.id, w.startedAt).size,
      }
    })
  }, [])

  let lastMonth = ''
  return (
    <main className="screen">
      <header className="topbar"><span className="label">{t.tabHistory}</span></header>
      <div className="scroll">
        {rows?.length === 0 && <p className="empty label muted">{t.noHistory}</p>}
        <ul>
          {rows?.map(({ w, name, sets, tonnage, prs }) => {
            const d = new Date(w.startedAt)
            const month = d.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })
            const header = month !== lastMonth ? month : null
            lastMonth = month
            return (
              <li key={w.id}>
                {header && <h2 className="month label muted">{header}</h2>}
                <button className="hist-row" onClick={() => nav.go({ name: 'workout', id: w.id })}>
                  <span className="hist-date">
                    <span className="hist-day">{String(d.getDate()).padStart(2, '0')}</span>
                    <span className="label muted">{d.toLocaleDateString('pl-PL', { weekday: 'short' })}</span>
                  </span>
                  <span className="hist-main">
                    <span className="hist-name">{name}</span>
                    <span className="label muted">
                      {fmtDuration((w.finishedAt ?? w.startedAt) - w.startedAt)} · {sets} {t.sets.toLowerCase()} · {fmtKg(Math.round(tonnage))} kg
                    </span>
                  </span>
                  {prs > 0 && <span className="pr-badge"><Trophy size={14} />{prs}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <TabBar current="history" nav={nav} />
    </main>
  )
}
