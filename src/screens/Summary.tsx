import { useLiveQuery } from 'dexie-react-hooks'
import { Trophy } from 'lucide-react'
import { db } from '../db'
import { liveSets, prSetIds } from '../lib/records'
import { fmtDuration, fmtKg } from '../lib/format'
import { t } from '../texts'

export default function Summary({ workoutId, onDone }: { workoutId: string; onDone: () => void }) {
  const data = useLiveQuery(async () => {
    const w = await db.workouts.get(workoutId)
    const sets = (await db.workoutSets.where('workoutId').equals(workoutId).toArray()).filter((s) => !s.deletedAt)
    const exIds = [...new Set([...sets].sort((a, b) => a.doneAt - b.doneAt).map((s) => s.exerciseId))]
    const rows = await Promise.all(
      exIds.map(async (id) => {
        const ex = await db.exercises.get(id)
        const mine = sets.filter((s) => s.exerciseId === id).sort((a, b) => a.setIndex - b.setIndex)
        return { name: ex?.name ?? '', sets: mine }
      }),
    )
    const prs = w ? prSetIds(await liveSets(), sets, workoutId, w.startedAt) : new Set<string>()
    return { w, sets, rows, prs }
  }, [workoutId])
  if (!data?.w) return null
  const { w, sets, rows, prs } = data
  const tonnage = sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0)

  return (
    <main className="screen summary">
      <header className="topbar"><span className="label">{t.summary}</span></header>
      <div className="stats">
        <div><span className="label muted">{t.duration}</span><span className="stat">{fmtDuration((w.finishedAt ?? Date.now()) - w.startedAt)}</span></div>
        <div><span className="label muted">{t.sets}</span><span className="stat">{sets.length}</span></div>
        <div><span className="label muted">{t.tonnage}</span><span className="stat">{fmtKg(Math.round(tonnage))}<small>kg</small></span></div>
      </div>
      {prs.size > 0 && <p className="pr-line label ok"><Trophy size={16} />{t.newRecords}: {prs.size}</p>}
      <ul className="summary-list">
        {rows.map((r) => (
          <li key={r.name}>
            <span className="summary-name">{r.name}</span>
            <span className="summary-sets">
              {r.sets.map((s) => <span key={s.id} className={prs.has(s.id) ? 'ok' : ''}>{fmtKg(s.weightKg)}×{s.reps}{prs.has(s.id) && <Trophy size={16} />}</span>)}
            </span>
          </li>
        ))}
      </ul>
      <div className="bottom"><button className="primary" onClick={onDone}>{t.done}</button></div>
    </main>
  )
}
