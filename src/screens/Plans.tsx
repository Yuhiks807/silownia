import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import TabBar from '../components/TabBar'
import { base, db, type Plan } from '../db'
import type { Nav } from '../lib/nav'
import { t } from '../texts'

export default function Plans({ nav }: { nav: Nav }) {
  const plans = useLiveQuery(async () => {
    const ps = (await db.plans.toArray()).filter((p) => !p.deletedAt)
    return Promise.all(ps.map(async (p) => ({
      p,
      days: (await db.planDays.where('planId').equals(p.id).toArray()).filter((d) => !d.deletedAt).length,
    })))
  }, [])

  const create = async (kind: Plan['kind']) => {
    const hasActive = plans?.some(({ p }) => p.active && p.kind === kind)
    const plan = { ...base(), name: kind === 'bieg' ? t.runPlanName : t.newPlanName, kind, active: !hasActive }
    await db.plans.add(plan)
    const day = { ...base(), planId: plan.id, name: kind === 'bieg' ? t.runDay(0) : t.dayName(0), order: 0 }
    await db.planDays.add(day)
    if (kind === 'bieg') await db.planRuns.add({ ...base(), planDayId: day.id, description: '', targetDistanceM: 5000, targetDurationS: null })
    nav.go({ name: 'plan', id: plan.id })
  }

  const section = (kind: Plan['kind'], title: string) => {
    const list = plans?.filter(({ p }) => p.kind === kind) ?? []
    return (
      <>
        <h2 className="month label muted">{title}</h2>
        <ul className="day-list">
          {list.map(({ p, days }) => (
            <li key={p.id}>
              <button className="day" onClick={() => nav.go({ name: 'plan', id: p.id })}>
                <span className="day-name small">{p.name}</span>
                <span className="label muted">
                  {t.days(days)}{p.active && <span className="accent"> · {t.active}</span>}
                </span>
                <ChevronRight className="day-go" size={28} strokeWidth={1.5} />
              </button>
            </li>
          ))}
        </ul>
      </>
    )
  }

  return (
    <main className="screen">
      <header className="topbar"><span className="label">{t.plans}</span></header>
      <div className="scroll">
        {section('silownia', t.gym)}
        {section('bieg', t.running)}
      </div>
      <div className="bottom tight two">
        <button className="secondary" onClick={() => create('silownia')}>{t.newGymPlan}</button>
        <button className="secondary" onClick={() => create('bieg')}>{t.newRunPlan}</button>
      </div>
      <TabBar current="plans" nav={nav} />
    </main>
  )
}
