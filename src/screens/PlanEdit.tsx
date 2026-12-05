import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowUp, ChevronLeft, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import Stepper from '../components/Stepper'
import { base, db, type PlanDay, type PlanExercise, type PlanRun } from '../db'
import { fmtClock, fmtKg, fmtKm } from '../lib/format'
import type { Nav } from '../lib/nav'
import { useConfirm } from '../lib/useConfirm'
import { t } from '../texts'

const STEPS = [1, 1.25, 2.5, 5]
const now = () => Date.now()

export default function PlanEdit({ id, nav }: { id: string; nav: Nav }) {
  const confirm = useConfirm()
  const [open, setOpen] = useState<string | null>(null)

  const data = useLiveQuery(async () => {
    const plan = await db.plans.get(id)
    const days = (await db.planDays.where('planId').equals(id).sortBy('order')).filter((d) => !d.deletedAt)
    const items = await Promise.all(days.map(async (d) =>
      (await db.planExercises.where('planDayId').equals(d.id).sortBy('order')).filter((i) => !i.deletedAt)))
    const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
    const runs = await Promise.all(days.map(async (d) =>
      (await db.planRuns.where('planDayId').equals(d.id).toArray()).find((r) => !r.deletedAt)))
    return { plan, days, items, exercises, runs }
  }, [id])
  if (!data?.plan) return null
  const { plan, days, items, exercises, runs } = data
  const isRun = plan.kind === 'bieg'

  const rename = (name: string) => db.plans.update(id, { name, updatedAt: now() })
  const setActive = async () => {
    const all = await db.plans.toArray()
    await Promise.all(all.filter((p) => p.active && p.kind === plan.kind).map((p) => db.plans.update(p.id, { active: false, updatedAt: now() })))
    await db.plans.update(id, { active: true, updatedAt: now() })
  }
  const removePlan = async () => {
    await db.plans.update(id, { deletedAt: now(), active: false, updatedAt: now() })
    nav.back()
  }
  const addDay = async () => {
    const day = { ...base(), planId: id, name: isRun ? t.runDay(days.length) : t.dayName(days.length), order: (days.at(-1)?.order ?? -1) + 1 }
    await db.planDays.add(day)
    if (isRun) await db.planRuns.add({ ...base(), planDayId: day.id, description: '', targetDistanceM: 5000, targetDurationS: null })
  }
  const patchRun = (r: PlanRun, p: Partial<PlanRun>) => db.planRuns.update(r.id, { ...p, updatedAt: now() })
  const renameDay = (d: PlanDay, name: string) => db.planDays.update(d.id, { name, updatedAt: now() })
  const removeDay = (d: PlanDay) => db.planDays.update(d.id, { deletedAt: now(), updatedAt: now() })
  const patch = (i: PlanExercise, p: Partial<PlanExercise>) => db.planExercises.update(i.id, { ...p, updatedAt: now() })
  const removeItem = (i: PlanExercise) => { setOpen(null); return patch(i, { deletedAt: now() }) }
  const move = async (list: PlanExercise[], k: number, d: number) => {
    const a = list[k], b = list[k + d]
    if (!b) return
    await Promise.all([patch(a, { order: b.order }), patch(b, { order: a.order })])
  }

  return (
    <main className="screen">
      <header className="topbar">
        <button className="back label" onClick={nav.back}><ChevronLeft size={20} />{t.plans}</button>
        <button className={`label ${confirm.armed === 'plan' ? 'accent' : 'muted'}`} onClick={() => confirm.ask('plan', removePlan)}>
          {confirm.armed === 'plan' ? t.sure : t.deletePlan}
        </button>
      </header>
      <div className="scroll">
        <div className="plan-head">
          <input className="plan-name" aria-label={t.planName} defaultValue={plan.name} onBlur={(e) => rename(e.target.value.trim() || plan.name)} />
          {plan.active
            ? <span className="label accent">{t.active}</span>
            : <button className="chip" onClick={setActive}>{t.setActive}</button>}
        </div>

        {days.length === 0 && <p className="empty label muted">{t.noDays}</p>}
        {days.map((d, di) => (
          <section key={d.id} className="plan-day">
            <div className="plan-day-head">
              <input className="day-input" defaultValue={d.name} onBlur={(e) => renameDay(d, e.target.value.trim() || d.name)} />
              <button className={`icon-btn${confirm.armed === d.id ? ' accent' : ''}`} aria-label={t.deleteDay} onClick={() => confirm.ask(d.id, () => removeDay(d))}>
                {confirm.armed === d.id ? <span className="label">{t.sure}</span> : <Trash2 size={20} />}
              </button>
            </div>
            {isRun && runs[di] && (() => {
              const r = runs[di]!
              return (
                <div className="run-day">
                  <input className="note-input" placeholder={t.descriptionPh} defaultValue={r.description}
                    onBlur={(e) => patchRun(r, { description: e.target.value.trim() })} />
                  <div className="steppers">
                    <Stepper label={t.targetDistance} value={r.targetDistanceM ?? 0} step={500} max={100000}
                      display={r.targetDistanceM ? fmtKm(r.targetDistanceM) : t.none}
                      onChange={(v) => patchRun(r, { targetDistanceM: v || null })} />
                    <Stepper label={t.targetTime} value={Math.round((r.targetDurationS ?? 0) / 60)} step={1} max={600}
                      display={r.targetDurationS ? String(Math.round(r.targetDurationS / 60)) : t.none}
                      onChange={(v) => patchRun(r, { targetDurationS: v ? v * 60 : null })} />
                  </div>
                </div>
              )
            })()}
            {!isRun && <>
            <ul>
              {items[di].length === 0 && <li className="empty label muted">{t.emptyDay}</li>}
              {items[di].map((i, k) => {
                const ex = exercises.get(i.exerciseId)
                const isOpen = open === i.id
                return (
                  <li key={i.id} className={`plan-ex${isOpen ? ' open' : ''}`}>
                    <button className="plan-ex-row" onClick={() => setOpen(isOpen ? null : i.id)}>
                      <span className="plan-ex-name">{ex?.name}</span>
                      <span className="plan-ex-meta">{i.sets}×{i.repsMin}–{i.repsMax} · {fmtClock(i.restSec * 1000)}</span>
                    </button>
                    {isOpen && ex && (
                      <div className="plan-ex-edit">
                        <div className="steppers">
                          <Stepper label={t.sets} value={i.sets} min={1} max={10} onChange={(sets) => patch(i, { sets })} />
                          <Stepper label={t.restSec} value={i.restSec} step={15} min={15} max={600} display={fmtClock(i.restSec * 1000)} onChange={(restSec) => patch(i, { restSec })} />
                          <Stepper label={t.repsFrom} value={i.repsMin} min={1} max={i.repsMax} onChange={(repsMin) => patch(i, { repsMin })} />
                          <Stepper label={t.repsTo} value={i.repsMax} min={i.repsMin} max={50} onChange={(repsMax) => patch(i, { repsMax })} />
                        </div>
                        <div className="step-choice">
                          <span className="label muted">{t.weightStep}</span>
                          {STEPS.map((s) => (
                            <button key={s} className={`chip${ex.weightStep === s ? ' on' : ''}`}
                              onClick={() => db.exercises.update(ex.id, { weightStep: s, updatedAt: now() })}>{fmtKg(s)}</button>
                          ))}
                        </div>
                        <div className="row-actions">
                          <button className="icon-btn" aria-label={t.moveUp} disabled={k === 0} onClick={() => move(items[di], k, -1)}><ArrowUp size={22} /></button>
                          <button className="icon-btn" aria-label={t.moveDown} disabled={k === items[di].length - 1} onClick={() => move(items[di], k, 1)}><ArrowDown size={22} /></button>
                          <button className={`icon-btn wide${confirm.armed === i.id ? ' accent' : ''}`} onClick={() => confirm.ask(i.id, () => removeItem(i))}>
                            {confirm.armed === i.id ? <span className="label">{t.sure}</span> : <><Trash2 size={20} /><span className="label">Usuń</span></>}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <button className="add-row label" onClick={() => nav.go({ name: 'picker', dayId: d.id })}><Plus size={18} />{t.addExercise}</button>
            </>}
          </section>
        ))}
      </div>
      <div className="bottom"><button className="secondary" onClick={addDay}>{t.addDay}</button></div>
    </main>
  )
}
