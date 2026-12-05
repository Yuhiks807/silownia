import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, TrendingUp, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import NumberField from '../components/NumberField'
import RestBar from '../components/RestBar'
import { base, db, type Workout, type WorkoutSet } from '../db'
import { fmtClock, fmtKg, parseKg } from '../lib/format'
import { liveSets, prSetIds } from '../lib/records'
import { suggest } from '../lib/suggest'
import { unlock } from '../lib/sound'
import { useRestTimer } from '../lib/useRestTimer'
import { useWakeLock } from '../lib/useWakeLock'
import { t } from '../texts'

const parseReps = (s: string) => Math.max(0, Math.round(Number(s.replace(/\D/g, '')) || 0))

export default function WorkoutScreen({ workout, onFinished }: { workout: Workout; onFinished: (id: string) => void }) {
  useWakeLock(true)
  const rest = useRestTimer()

  const data = useLiveQuery(async () => {
    const day = workout.planDayId ? await db.planDays.get(workout.planDayId) : undefined
    const items = workout.planDayId
      ? (await db.planExercises.where('planDayId').equals(workout.planDayId).sortBy('order')).filter((i) => !i.deletedAt)
      : []
    const exercises = await Promise.all(items.map((i) => db.exercises.get(i.exerciseId)))
    const sets = (await db.workoutSets.where('workoutId').equals(workout.id).toArray()).filter((s) => !s.deletedAt)
    const deletedWorkouts = new Set((await db.workouts.filter((w) => !!w.deletedAt).primaryKeys()) as string[])
    // Serie z poprzedniego zakończonego treningu, w którym było dane ćwiczenie.
    const last: Record<string, WorkoutSet[]> = {}
    for (const i of items) {
      const prev = (await db.workoutSets.where('exerciseId').equals(i.exerciseId).toArray())
        .filter((s) => s.workoutId !== workout.id && !s.deletedAt && !deletedWorkouts.has(s.workoutId))
      const lastWorkoutId = prev.sort((a, b) => b.doneAt - a.doneAt)[0]?.workoutId
      last[i.exerciseId] = prev.filter((s) => s.workoutId === lastWorkoutId).sort((a, b) => a.setIndex - b.setIndex)
    }
    const prs = prSetIds(await liveSets(), sets, workout.id, workout.startedAt)
    return { day, items, exercises, sets, last, prs }
  }, [workout.id])

  const [idx, setIdx] = useState(0)
  const [weight, setWeight] = useState(0)
  const [reps, setReps] = useState(0)
  const [editing, setEditing] = useState<WorkoutSet | null>(null)
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const item = data?.items[idx]
  const exercise = data?.exercises[idx]
  const current = useMemo(
    () => (data && item ? data.sets.filter((s) => s.exerciseId === item.exerciseId).sort((a, b) => a.setIndex - b.setIndex) : []),
    [data, item],
  )
  const last = (item && data?.last[item.exerciseId]) || []
  const sug = item && exercise ? suggest(item, exercise.weightStep, current, last) : null

  // Po zmianie ćwiczenia lub zapisaniu serii wpisujemy podpowiedź.
  useEffect(() => {
    if (sug && !editing) { setWeight(sug.weightKg); setReps(sug.reps) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, current.length, editing])

  if (data && data.items.length === 0) {
    return (
      <main className="screen">
        <header className="topbar"><span className="label">{data.day?.name}</span></header>
        <p className="empty label muted">{t.emptyDay}</p>
        <div className="bottom"><button className="primary" onClick={async () => {
          await db.workouts.update(workout.id, { deletedAt: Date.now(), finishedAt: Date.now(), updatedAt: Date.now() })
        }}>{t.back}</button></div>
      </main>
    )
  }
  if (!data || !item || !exercise || !sug) return null

  const doneCount = (i: number) => data.sets.filter((s) => s.exerciseId === data.items[i].exerciseId).length

  const saveSet = async () => {
    unlock()
    if (editing) {
      await db.workoutSets.update(editing.id, { weightKg: weight, reps, updatedAt: Date.now() })
      setEditing(null)
      return
    }
    await db.workoutSets.add({
      ...base(), workoutId: workout.id, exerciseId: item.exerciseId,
      setIndex: current.length + 1, weightKg: weight, reps, doneAt: Date.now(),
    })
    rest.start(item.restSec)
    // Ostatnia seria z planu: przechodzimy do następnego niedokończonego ćwiczenia.
    if (current.length + 1 >= item.sets) {
      const next = data.items.findIndex((it, i) => i !== idx && doneCount(i) < it.sets)
      if (next >= 0) setIdx(next)
    }
  }

  const removeSet = async () => {
    if (!editing) return
    await db.workoutSets.update(editing.id, { deletedAt: Date.now(), updatedAt: Date.now() })
    // Przenumeruj pozostałe serie tego ćwiczenia.
    const rest = current.filter((s) => s.id !== editing.id)
    await Promise.all(rest.map((s, i) => db.workoutSets.update(s.id, { setIndex: i + 1, updatedAt: Date.now() })))
    setEditing(null)
  }

  const finish = async () => {
    if (!confirmFinish) {
      setConfirmFinish(true)
      setTimeout(() => setConfirmFinish(false), 3000)
      return
    }
    rest.stop()
    await db.workouts.update(workout.id, { finishedAt: Date.now(), updatedAt: Date.now() })
    onFinished(workout.id)
  }

  const go = (d: number) => { setEditing(null); setIdx((idx + d + data.items.length) % data.items.length) }
  const setNo = editing ? editing.setIndex : current.length + 1

  return (
    <main className="screen workout">
      <header className="topbar">
        <span className="label">{data.day?.name} · {fmtClock(now - workout.startedAt)}</span>
        <button className={`finish label${confirmFinish ? ' armed' : ''}`} onClick={finish}>
          {confirmFinish ? t.confirmFinish : t.finish}
        </button>
      </header>

      <nav className="ex-strip" aria-label="Ćwiczenia">
        {data.items.map((it, i) => {
          const n = doneCount(i)
          return (
            <button key={it.id} className={`ex-chip${i === idx ? ' on' : ''}${n >= it.sets ? ' done' : ''}`} onClick={() => { setEditing(null); setIdx(i) }}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <span className="ex-chip-count">{n}/{it.sets}</span>
            </button>
          )
        })}
      </nav>

      <section className="ex-head">
        <button className="arrow" aria-label="Poprzednie ćwiczenie" onClick={() => go(-1)}><ChevronLeft size={36} strokeWidth={1.5} /></button>
        <div className="ex-title">
          <h1>{exercise.name}</h1>
          <p className="label muted">
            {t.set} {setNo}/{item.sets} · {t.target} {item.repsMin}–{item.repsMax} · {t.rest} {fmtClock(item.restSec * 1000)}
          </p>
        </div>
        <button className="arrow" aria-label="Następne ćwiczenie" onClick={() => go(1)}><ChevronRight size={36} strokeWidth={1.5} /></button>
      </section>

      <section className="history">
        <div className="history-row">
          <span className="label muted">{t.lastTime}</span>
          <span className="history-sets">
            {last.length ? last.map((s) => `${fmtKg(s.weightKg)}×${s.reps}`).join('  ') : '—'}
          </span>
        </div>
        {current.length > 0 && (
          <ol className="done-sets">
            {current.map((s) => (
              <li key={s.id}>
                <button className={`${editing?.id === s.id ? 'on' : ''}${data.prs.has(s.id) ? ' pr' : ''}`} onClick={() => {
                  if (editing?.id === s.id) { setEditing(null); return }
                  setEditing(s); setWeight(s.weightKg); setReps(s.reps)
                }}>
                  <span className="label muted">{s.setIndex}</span>
                  <span>{fmtKg(s.weightKg)}×{s.reps}</span>
                  {data.prs.has(s.id) && <Trophy size={16} />}
                </button>
              </li>
            ))}
          </ol>
        )}
        {sug.progressed && current.length === 0 && !editing && (
          <p className="progress-tag label"><TrendingUp size={16} strokeWidth={2} />{t.progression(fmtKg(exercise.weightStep), item.repsMax)}</p>
        )}
        {!last.length && current.length === 0 && <p className="label muted">{t.firstTime}</p>}
      </section>

      <section className="hero">
        <NumberField big label={t.kg} value={weight} step={exercise.weightStep} format={fmtKg} parse={parseKg} onChange={setWeight} />
        <NumberField label={t.reps} value={reps} step={1} format={String} parse={parseReps} onChange={setReps} />
      </section>

      <div className="bottom">
        {rest.active && !editing && (
          <RestBar remaining={rest.remaining} total={rest.total} onAdd={() => rest.add(30)} onSkip={rest.stop} />
        )}
        {editing ? (
          <div className="edit-actions">
            <button className="secondary" onClick={removeSet}>{t.remove}</button>
            <button className="primary" onClick={saveSet}>{t.saveEdit}</button>
          </div>
        ) : (
          <button className="primary" onClick={saveSet}>{t.saveSet(setNo)}</button>
        )}
      </div>
    </main>
  )
}
