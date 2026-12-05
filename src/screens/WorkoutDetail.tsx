import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Trash2, Trophy } from 'lucide-react'
import { useState } from 'react'
import Stepper from '../components/Stepper'
import { db, type WorkoutSet } from '../db'
import { fmtDuration, fmtKg } from '../lib/format'
import type { Nav } from '../lib/nav'
import { liveSets, prSetIds } from '../lib/records'
import { useConfirm } from '../lib/useConfirm'
import { t } from '../texts'

const now = () => Date.now()

export default function WorkoutDetail({ id, nav }: { id: string; nav: Nav }) {
  const confirm = useConfirm()
  const [open, setOpen] = useState<string | null>(null)
  const data = useLiveQuery(async () => {
    const w = await db.workouts.get(id)
    if (!w) return null
    const all = await liveSets()
    const sets = all.filter((s) => s.workoutId === id)
    const day = w.planDayId ? await db.planDays.get(w.planDayId) : undefined
    const order = [...new Set([...sets].sort((a, b) => a.doneAt - b.doneAt).map((s) => s.exerciseId))]
    const exs = await Promise.all(order.map((e) => db.exercises.get(e)))
    return { w, day, sets, exs, prs: prSetIds(all, sets, id, w.startedAt) }
  }, [id])
  if (!data) return null
  const { w, day, sets, exs, prs } = data
  const tonnage = sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0)

  const patch = (s: WorkoutSet, p: Partial<WorkoutSet>) => db.workoutSets.update(s.id, { ...p, updatedAt: now() })
  const removeSet = async (s: WorkoutSet) => {
    setOpen(null)
    await patch(s, { deletedAt: now() })
    const rest = sets.filter((x) => x.exerciseId === s.exerciseId && x.id !== s.id).sort((a, b) => a.setIndex - b.setIndex)
    await Promise.all(rest.map((x, i) => patch(x, { setIndex: i + 1 })))
  }
  const removeWorkout = async () => {
    await db.workouts.update(id, { deletedAt: now(), updatedAt: now() })
    nav.back()
  }

  return (
    <main className="screen">
      <header className="topbar">
        <button className="back label" onClick={nav.back}><ChevronLeft size={20} />{t.tabHistory}</button>
        <button className={`label ${confirm.armed === 'w' ? 'accent' : 'muted'}`} onClick={() => confirm.ask('w', removeWorkout)}>
          {confirm.armed === 'w' ? t.sure : t.deleteWorkout}
        </button>
      </header>
      <div className="scroll">
        <div className="detail-head">
          <span className="label muted">{new Date(w.startedAt).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
          <h1 className="detail-title">{day?.name ?? t.freeWorkout}</h1>
        </div>
        <div className="stats">
          <div><span className="label muted">{t.duration}</span><span className="stat">{fmtDuration((w.finishedAt ?? w.startedAt) - w.startedAt)}</span></div>
          <div><span className="label muted">{t.sets}</span><span className="stat">{sets.length}</span></div>
          <div><span className="label muted">{t.tonnage}</span><span className="stat">{fmtKg(Math.round(tonnage))}<small>kg</small></span></div>
        </div>
        {exs.map((ex) => ex && (
          <section key={ex.id} className="detail-ex">
            <h2 className="summary-name">{ex.name}</h2>
            <ul className="detail-sets">
              {sets.filter((s) => s.exerciseId === ex.id).sort((a, b) => a.setIndex - b.setIndex).map((s) => (
                <li key={s.id} className={open === s.id ? 'open' : ''}>
                  <button className="detail-set" onClick={() => setOpen(open === s.id ? null : s.id)}>
                    <span className="label muted">{s.setIndex}</span>
                    <span className={prs.has(s.id) ? 'ok' : ''}>{fmtKg(s.weightKg)} × {s.reps}</span>
                    {prs.has(s.id) && <Trophy className="ok" size={18} />}
                  </button>
                  {open === s.id && (
                    <div className="detail-edit">
                      <Stepper label={t.kg} value={s.weightKg} step={ex.weightStep} display={fmtKg(s.weightKg)} max={1000} onChange={(weightKg) => patch(s, { weightKg })} />
                      <Stepper label={t.reps} value={s.reps} max={100} onChange={(reps) => patch(s, { reps })} />
                      <button className={`icon-btn${confirm.armed === s.id ? ' accent' : ''}`} aria-label={t.remove} onClick={() => confirm.ask(s.id, () => removeSet(s))}>
                        {confirm.armed === s.id ? <span className="label">{t.sure}</span> : <Trash2 size={20} />}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}
