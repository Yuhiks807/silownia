import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from './db'
import type { Nav, Route } from './lib/nav'
import Body from './screens/Body'
import GoalEdit from './screens/GoalEdit'
import History from './screens/History'
import MeasureEntry from './screens/MeasureEntry'
import Home from './screens/Home'
import NewExercise from './screens/NewExercise'
import Pair from './screens/Pair'
import PlanEdit from './screens/PlanEdit'
import Picker from './screens/Picker'
import Plans from './screens/Plans'
import Records from './screens/Records'
import RunEntry from './screens/RunEntry'
import Summary from './screens/Summary'
import WorkoutScreen from './screens/Workout'
import WorkoutDetail from './screens/WorkoutDetail'

export default function App() {
  const [summaryId, setSummaryId] = useState<string | null>(null)
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }])
  const nav: Nav = useMemo(() => ({
    go: (r) => setStack((s) => [...s, r]),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
    tab: (r) => setStack([r]),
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
    case 'history': return <History nav={nav} />
    case 'records': return <Records nav={nav} />
    case 'workout': return <WorkoutDetail key={r.id} id={r.id} nav={nav} />
    case 'plans': return <Plans nav={nav} />
    case 'pair': return <Pair nav={nav} />
    case 'run': return <RunEntry key={r.id ?? r.planDayId ?? 'new'} id={r.id} planDayId={r.planDayId} nav={nav} />
    case 'body': return <Body key={String(r.partner)} partner={r.partner} nav={nav} />
    case 'measure': return <MeasureEntry key={r.id ?? 'new'} id={r.id} nav={nav} />
    case 'goal': return <GoalEdit key={r.id ?? 'new'} id={r.id} nav={nav} />
    case 'plan': return <PlanEdit key={r.id} id={r.id} nav={nav} />
    case 'picker': return <Picker dayId={r.dayId} nav={nav} />
    case 'newExercise': return <NewExercise dayId={r.dayId} nav={nav} />
    default: return <Home nav={nav} />
  }
}
