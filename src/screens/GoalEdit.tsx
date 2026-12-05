import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import NumberField from '../components/NumberField'
import Stepper from '../components/Stepper'
import { base, db, type Goal } from '../db'
import { fmtKg, fmtKm, parseDec, parseKg } from '../lib/format'
import type { Nav } from '../lib/nav'
import { latest } from '../lib/stats'
import { useConfirm } from '../lib/useConfirm'
import { t } from '../texts'

const KINDS: Goal['kind'][] = ['lift', 'body', 'run']

export default function GoalEdit({ id, nav }: { id?: string; nav: Nav }) {
  const confirm = useConfirm()
  const [kind, setKind] = useState<Goal['kind']>('lift')
  const [exerciseId, setExerciseId] = useState('')
  const [liftKg, setLiftKg] = useState(60)
  const [reps, setReps] = useState(5)
  const [bodyKg, setBodyKg] = useState(75)
  const [runKm, setRunKm] = useState(10)
  const [loaded, setLoaded] = useState(false)

  const ctx = useLiveQuery(async () => {
    const goal = id ? await db.goals.get(id) : undefined
    const exercises = (await db.exercises.toArray()).filter((e) => !e.deletedAt).sort((a, b) => a.name.localeCompare(b.name, 'pl'))
    const sets = (await db.workoutSets.toArray()).filter((s) => !s.deletedAt)
    const used = new Set(sets.map((s) => s.exerciseId))
    const ms = (await db.measurements.toArray()).filter((m) => !m.deletedAt).sort((a, b) => a.date - b.date)
    return { goal, exercises, used, weight: latest(ms, 'weightKg')?.value ?? null, sets }
  }, [id])

  useEffect(() => {
    if (!ctx || loaded) return
    const g = ctx.goal
    if (g) {
      setKind(g.kind)
      if (g.kind === 'lift') { setExerciseId(g.exerciseId ?? ''); setLiftKg(g.target); setReps(g.reps ?? 1) }
      if (g.kind === 'body') setBodyKg(g.target)
      if (g.kind === 'run') setRunKm(g.target / 1000)
    } else if (ctx.weight) setBodyKg(ctx.weight)
    setLoaded(true)
  }, [ctx, loaded])

  // Po wyborze ćwiczenia podpowiedz ciężar: ostatni najcięższy + 10%.
  const pickExercise = (exId: string) => {
    setExerciseId(exId)
    const heaviest = Math.max(0, ...(ctx?.sets ?? []).filter((s) => s.exerciseId === exId).map((s) => s.weightKg))
    if (heaviest > 0 && !ctx?.goal) setLiftKg(Math.ceil((heaviest * 1.1) / 2.5) * 2.5)
  }

  const ok = kind === 'lift' ? !!exerciseId && liftKg > 0 && reps > 0 : kind === 'body' ? bodyKg > 0 : runKm > 0
  const save = async () => {
    if (!ok) return
    const data = {
      kind,
      exerciseId: kind === 'lift' ? exerciseId : null,
      target: kind === 'lift' ? liftKg : kind === 'body' ? bodyKg : Math.round(runKm * 1000),
      reps: kind === 'lift' ? reps : null,
      start: kind === 'body' ? (ctx?.goal?.kind === 'body' ? ctx.goal.start : ctx?.weight ?? null) : null,
      updatedAt: Date.now(),
    }
    if (ctx?.goal) await db.goals.update(ctx.goal.id, data)
    else await db.goals.add({ ...base(), ...data })
    nav.back()
  }
  const remove = async () => {
    if (ctx?.goal) await db.goals.update(ctx.goal.id, { deletedAt: Date.now(), updatedAt: Date.now() })
    nav.back()
  }

  const used = ctx?.exercises.filter((e) => ctx.used.has(e.id)) ?? []
  const rest = ctx?.exercises.filter((e) => !ctx.used.has(e.id)) ?? []
  return (
    <main className="screen run">
      <header className="topbar">
        <button className="back label" onClick={nav.back}><ChevronLeft size={20} />{t.back}</button>
        {ctx?.goal
          ? <button className={`label ${confirm.armed === 'g' ? 'accent' : 'muted'}`} onClick={() => confirm.ask('g', remove)}>{confirm.armed === 'g' ? t.sure : t.deleteGoal}</button>
          : <span className="label">{t.newGoal}</span>}
      </header>
      <div className="segment three">
        {KINDS.map((k) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{t.goalKinds[k]}</button>)}
      </div>
      <div className="scroll run-form">
        {kind === 'lift' && (
          <>
            <label className="run-field">
              <span className="label muted">{t.exercise}</span>
              <select className="select" value={exerciseId} onChange={(e) => pickExercise(e.target.value)}>
                <option value="" disabled>{t.chooseExercise}</option>
                {used.length > 0 && <optgroup label={t.doneBefore}>{used.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>}
                <optgroup label={t.allExercises}>{rest.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>
              </select>
            </label>
            <div className="run-field">
              <span className="label muted">{t.targetWeight}</span>
              <NumberField label={t.kg} value={liftKg} step={2.5} format={fmtKg} parse={parseKg} onChange={setLiftKg} />
            </div>
            <Stepper label={t.targetReps} value={reps} min={1} max={30} onChange={setReps} />
            <p className="label muted hint">{t.liftGoalHint}</p>
          </>
        )}
        {kind === 'body' && (
          <div className="run-field">
            <span className="label muted">{t.targetBody}</span>
            <NumberField label={t.kg} value={bodyKg} step={0.5} per={10} format={fmtKg} parse={(s) => parseDec(s) ?? 0} onChange={setBodyKg} />
            <p className="label muted hint">{ctx?.weight ? t.lastValue(`${fmtKg(ctx.weight)} kg`) : t.goalBodyNeedsWeight}</p>
          </div>
        )}
        {kind === 'run' && (
          <div className="run-field">
            <span className="label muted">{t.targetRun}</span>
            <NumberField label={t.km} value={runKm} step={0.5} per={10} format={(n) => fmtKm(n * 1000)} parse={(s) => parseDec(s) ?? 0} onChange={setRunKm} />
          </div>
        )}
      </div>
      <div className="bottom"><button className="primary" disabled={!ok} onClick={save}>{t.save}</button></div>
    </main>
  )
}
