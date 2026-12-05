import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { base, db } from '../db'
import { daysBetween } from '../lib/format'
import { unlock } from '../lib/sound'
import { t } from '../texts'

export default function Home() {
  const days = useLiveQuery(async () => {
    const plan = await db.plans.filter((p) => p.active && p.kind === 'silownia').first()
    if (!plan) return []
    const pds = (await db.planDays.where('planId').equals(plan.id).sortBy('order'))
    return Promise.all(
      pds.map(async (pd) => {
        const items = await db.planExercises.where('planDayId').equals(pd.id).sortBy('order')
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
        <span className="label">{t.appName}</span>
        <span className="label muted">{new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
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
    </main>
  )
}
