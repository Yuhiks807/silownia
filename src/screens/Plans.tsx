import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { base, db } from '../db'
import type { Nav } from '../lib/nav'
import { t } from '../texts'

export default function Plans({ nav }: { nav: Nav }) {
  const plans = useLiveQuery(async () => {
    const ps = (await db.plans.toArray()).filter((p) => !p.deletedAt && p.kind === 'silownia')
    return Promise.all(ps.map(async (p) => ({
      p,
      days: (await db.planDays.where('planId').equals(p.id).toArray()).filter((d) => !d.deletedAt).length,
    })))
  }, [])

  const create = async () => {
    const hasActive = plans?.some(({ p }) => p.active)
    const plan = { ...base(), name: t.newPlanName, kind: 'silownia' as const, active: !hasActive }
    await db.plans.add(plan)
    await db.planDays.add({ ...base(), planId: plan.id, name: t.dayName(0), order: 0 })
    nav.go({ name: 'plan', id: plan.id })
  }

  return (
    <main className="screen">
      <header className="topbar">
        <button className="back label" onClick={nav.back}><ChevronLeft size={20} />{t.back}</button>
        <span className="label">{t.plans}</span>
      </header>
      <div className="scroll">
        <ul className="day-list">
          {plans?.map(({ p, days }) => (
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
      </div>
      <div className="bottom"><button className="primary" onClick={create}>{t.newPlan}</button></div>
    </main>
  )
}
