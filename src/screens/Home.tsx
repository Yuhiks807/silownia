import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, ListChecks } from 'lucide-react'
import { base, db } from '../db'
import { daysBetween } from '../lib/format'
import type { Nav } from '../lib/nav'
import { unlock } from '../lib/sound'
import { t } from '../texts'

export default function Home({ nav }: { nav: Nav }) {
  const days = useLiveQuery(async () => {
    const plan = await db.plans.filter((p) => p.active && !p.deletedAt && p.kind === 'silownia').first()
    if (!plan) return []
    const pds = (await db.planDays.where('planId').equals(plan.id).sortBy('order')).filter((d) => !d.deletedAt)
    return Promise.all(
      pds.map(async (pd) => {
        const items = (await db.planExercises.where('planDayId').equals(pd.id).sortBy('order')).filter((i) => !i.deletedAt)
        const names = await Promise.all(items.map(async (i) => (await db.exercises.get(i.exerciseId))?.name ?? ''))
        const last = (await db.workouts.where('planDayId').equals(pd.id).filter((w) => w.finishedAt !== null).sortBy('startedAt')).at(-1)
        return { pd, names, last }
      }),
    )
  }, [])

  const start = async (planDayId: string) => {
    unlock()
    await db.workouts.add({ ...base(), planDayId, startedAt: Date.now(), finishedAt: null, note: '' })
  }

  return (
    <main className="screen home">
      <header className="topbar">
        <span className="label muted">{new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <button className="label nav-btn" onClick={() => nav.go({ name: 'plans' })}><ListChecks size={18} />{t.plans}</button>
      </header>
      <h1 className="home-title">{t.chooseDay}</h1>
      <ul className="day-list">
        {days?.map(({ pd, names, last }) => (
          <li key={pd.id}>
            <button className="day" onClick={() => start(pd.id)}>
              <span className="day-name">{pd.name}</span>
              <span className="day-meta label muted">
                {t.lastTime}: {last ? t.daysAgo(daysBetween(last.startedAt, Date.now())) : t.never}
              </span>
              <span className="day-ex">{names.join(' · ')}</span>
              <ChevronRight className="day-go" size={32} strokeWidth={1.5} />
            </button>
          </li>
        ))}
      </ul>
      {days && days.length === 0 && (
        <div className="empty">
          <p className="label muted">{t.noActivePlan}</p>
          <button className="chip" onClick={() => nav.go({ name: 'plans' })}>{t.goToPlans}</button>
        </div>
      )}
    </main>
  )
}
