import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from './db'
import type { Nav, Route } from './lib/nav'
import Home from './screens/Home'
import NewExercise from './screens/NewExercise'
import PlanEdit from './screens/PlanEdit'
import Picker from './screens/Picker'
import Plans from './screens/Plans'
import Summary from './screens/Summary'
import WorkoutScreen from './screens/Workout'

export default function App() {
  const [summaryId, setSummaryId] = useState<string | null>(null)
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }])
  const nav: Nav = useMemo(() => ({
    go: (r) => setStack((s) => [...s, r]),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
  }), [])

  // Niezakończony trening wraca po zamknięciu i ponownym otwarciu aplikacji.
  const active = useLiveQuery(
    () => db.workouts.filter((w) => w.finishedAt === null && w.deletedAt === null).first(),
    [],
    'loading' as const,
  )
  if (active === 'loading') return null
  if (summaryId) return <Summary workoutId={summaryId} onDone={() => setSummaryId(null)} />
  if (active) return <WorkoutScreen workout={active} onFinished={setSummaryId} />

  const r = stack.at(-1)!
  switch (r.name) {
    case 'plans': return <Plans nav={nav} />
    case 'plan': return <PlanEdit key={r.id} id={r.id} nav={nav} />
    case 'picker': return <Picker dayId={r.dayId} nav={nav} />
    case 'newExercise': return <NewExercise dayId={r.dayId} nav={nav} />
    default: return <Home nav={nav} />
  }
}
