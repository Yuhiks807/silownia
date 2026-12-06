import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import TabBar from '../components/TabBar'
import { base, db } from '../db'
import { daysBetween } from '../lib/dates'
import { fmtKm, fmtRunTime } from '../lib/format'
import type { Nav } from '../lib/nav'
import { unlock } from '../lib/sound'
import { t } from '../texts'

type Mode = 'silownia' | 'bieg'
const MODE_KEY = 'silownia.mode'

export default function Home({ nav }: { nav: Nav }) {
  const [mode, setModeState] = useState<Mode>(() => (localStorage.getItem(MODE_KEY) as Mode) || 'silownia')
  const setMode = (m: Mode) => { localStorage.setItem(MODE_KEY, m); setModeState(m) }

  const days = useLiveQuery(async () => {
    const plan = await db.plans.filter((p) => p.active && !p.deletedAt && p.kind === mode).first()
    if (!plan) return []
    const pds = (await db.planDays.where('planId').equals(plan.id).sortBy('order')).filter((d) => !d.deletedAt)
    return Promise.all(
      pds.map(async (pd) => {
        let detail = ''
        let last: number | undefined
        if (mode === 'silownia') {
          const items = (await db.planExercises.where('planDayId').equals(pd.id).sortBy('order')).filter((i) => !i.deletedAt)
          const names = await Promise.all(items.map(async (i) => (await db.exercises.get(i.exerciseId))?.name ?? ''))
          detail = names.join(' · ')
          last = (await db.workouts.where('planDayId').equals(pd.id).filter((w) => w.finishedAt !== null && !w.deletedAt).sortBy('startedAt')).at(-1)?.startedAt
        } else {
          const r = (await db.planRuns.where('planDayId').equals(pd.id).toArray()).find((x) => !x.deletedAt)
          detail = [
            r?.description,
            r?.targetDistanceM ? `${fmtKm(r.targetDistanceM)} km` : '',
            r?.targetDurationS ? fmtRunTime(r.targetDurationS) : '',
          ].filter(Boolean).join(' · ')
          last = (await db.runs.where('planDayId').equals(pd.id).filter((x) => !x.deletedAt).sortBy('date')).at(-1)?.date
        }
        return { pd, detail, last }
      }),
    )
  }, [mode])

  const start = async (planDayId: string) => {
    if (mode === 'bieg') { nav.go({ name: 'run', planDayId }); return }
    unlock()
    await db.workouts.add({ ...base(), planDayId, startedAt: Date.now(), finishedAt: null, note: '' })
  }

  return (
    <main className="screen home">
      <header className="topbar">
        <span className="label muted">{new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </header>
      <div className="segment">
        <button className={mode === 'silownia' ? 'on' : ''} onClick={() => setMode('silownia')}>{t.gym}</button>
        <button className={mode === 'bieg' ? 'on' : ''} onClick={() => setMode('bieg')}>{t.running}</button>
      </div>
      <div className="scroll">
        <h1 className="home-title">{t.chooseDay}</h1>
        <ul className="day-list">
          {days?.map(({ pd, detail, last }) => (
            <li key={pd.id}>
              <button className="day" onClick={() => start(pd.id)}>
                <span className="day-name">{pd.name}</span>
                <span className="day-meta label muted">
                  {t.lastTime}: {last ? t.daysAgo(daysBetween(last, Date.now())) : t.never}
                </span>
                {detail && <span className="day-ex">{detail}</span>}
                <ChevronRight className="day-go" size={32} strokeWidth={1.5} />
              </button>
            </li>
          ))}
          {mode === 'bieg' && (
            <li>
              <button className="day free" onClick={() => nav.go({ name: 'run' })}>
                <span className="day-name small">{t.freeRun}</span>
                <Plus className="day-go" size={32} strokeWidth={1.5} />
              </button>
            </li>
          )}
        </ul>
        {days && days.length === 0 && (
          <div className="empty">
            <p className="label muted">{mode === 'bieg' ? t.noRunPlan : t.noActivePlan}</p>
            <button className="chip" onClick={() => nav.tab({ name: 'plans' })}>{t.goToPlans}</button>
          </div>
        )}
      </div>
      <TabBar current="home" nav={nav} />
    </main>
  )
}
