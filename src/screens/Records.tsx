import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import TabBar from '../components/TabBar'
import { db } from '../db'
import { muscleLabel } from '../exercises'
import { fmtKg, fmtKm, fmtPace, fmtRunTime } from '../lib/format'
import type { Nav } from '../lib/nav'
import { best, e1rm, liveSets } from '../lib/records'
import { t } from '../texts'

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })

export default function Records({ nav }: { nav: Nav }) {
  const [open, setOpen] = useState<string | null>(null)
  const rows = useLiveQuery(async () => {
    const all = await liveSets((s) => s.weightKg > 0 && s.reps > 0)
    const finished = new Set((await db.workouts.filter((w) => !!w.finishedAt).primaryKeys()) as string[])
    const sets = all.filter((s) => finished.has(s.workoutId))
    const exIds = [...new Set(sets.map((s) => s.exerciseId))]
    const rows = await Promise.all(exIds.map(async (id) => {
      const ex = await db.exercises.get(id)
      const mine = sets.filter((s) => s.exerciseId === id)
      const top = best(mine)!
      const heaviest = mine.reduce((h, s) => (s.weightKg > h.weightKg ? s : h), mine[0])
      // Najlepsza seria z każdego treningu, od najnowszego.
      const byWorkout = new Map<string, typeof mine>()
      for (const s of mine) byWorkout.set(s.workoutId, [...(byWorkout.get(s.workoutId) ?? []), s])
      const sessions = [...byWorkout.values()].map((ws) => best(ws)!).sort((a, b) => b.doneAt - a.doneAt).slice(0, 6)
      return { ex, top, heaviest, sessions }
    }))
    return rows.filter((r) => r.ex).sort((a, b) => a.ex!.name.localeCompare(b.ex!.name, 'pl'))
  }, [])
  const running = useLiveQuery(async () => {
    const runs = (await db.runs.toArray()).filter((r) => !r.deletedAt && r.distanceM > 0 && r.durationS > 0)
    if (!runs.length) return null
    const longest = runs.reduce((a, b) => (b.distanceM > a.distanceM ? b : a))
    const paced = runs.filter((r) => r.distanceM >= 1000)
    const fastest = paced.length ? paced.reduce((a, b) => (b.durationS / b.distanceM < a.durationS / a.distanceM ? b : a)) : null
    const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0)
    const month = runs.filter((r) => r.date >= m0.getTime())
    return { longest, fastest, monthM: month.reduce((s, r) => s + r.distanceM, 0), monthN: month.length }
  }, [])

  return (
    <main className="screen">
      <header className="topbar"><span className="label">{t.tabRecords}</span>{rows && rows.length > 0 && <span className="label muted">{t.e1rm}</span>}</header>
      <div className="scroll">
        {rows?.length === 0 && !running && <p className="empty label muted">{t.noRecords}</p>}
        {running && (
          <>
            <h2 className="month label muted">{t.running}</h2>
            <div className="run-recs">
              <div>
                <span className="label muted">{t.longestRun}</span>
                <span className="stat">{fmtKm(running.longest.distanceM)}<small>km</small></span>
                <span className="label muted">{fmtRunTime(running.longest.durationS)} · {fmtDate(running.longest.date)}</span>
              </div>
              <div>
                <span className="label muted">{t.fastestPace}</span>
                <span className="stat">{running.fastest ? fmtPace(running.fastest.distanceM, running.fastest.durationS) : '–'}<small>/km</small></span>
                <span className="label muted">{running.fastest ? `${fmtKm(running.fastest.distanceM)} km · ${fmtDate(running.fastest.date)}` : t.fastestPaceHint}</span>
              </div>
              <div>
                <span className="label muted">{t.monthDistance}</span>
                <span className="stat">{fmtKm(running.monthM)}<small>km</small></span>
                <span className="label muted">{t.totalRuns(running.monthN)}</span>
              </div>
            </div>
            {rows && rows.length > 0 && <h2 className="month label muted">{t.gym}</h2>}
          </>
        )}
        <ul>
          {rows?.map(({ ex, top, heaviest, sessions }) => (
            <li key={ex!.id} className={`rec${open === ex!.id ? ' open' : ''}`}>
              <button className="rec-row" onClick={() => setOpen(open === ex!.id ? null : ex!.id)}>
                <span className="rec-main">
                  <span className="rec-name">{ex!.name}</span>
                  <span className="label muted">{muscleLabel(ex!.primaryMuscle)} · {fmtKg(top.weightKg)} × {top.reps} · {fmtDate(top.doneAt)}</span>
                </span>
                <span className="rec-val">{fmtKg(Math.round(e1rm(top) * 2) / 2)}<small>kg</small></span>
              </button>
              {open === ex!.id && (
                <div className="rec-more">
                  <p className="label muted">{t.heaviest}: <span className="txt">{fmtKg(heaviest.weightKg)} × {heaviest.reps} · {fmtDate(heaviest.doneAt)}</span></p>
                  <p className="label muted">{t.sessions}</p>
                  <ul className="rec-sessions">
                    {sessions.map((s) => (
                      <li key={s.id}>
                        <span className="label muted">{fmtDate(s.doneAt)}</span>
                        <span>{fmtKg(s.weightKg)} × {s.reps}</span>
                        <span className="muted">{fmtKg(Math.round(e1rm(s) * 2) / 2)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="label muted hint">{t.e1rmHint}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
      <TabBar current="records" nav={nav} />
    </main>
  )
}
