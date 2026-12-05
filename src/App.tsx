import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from './db'
import Home from './screens/Home'
import Summary from './screens/Summary'
import WorkoutScreen from './screens/Workout'

export default function App() {
  const [summaryId, setSummaryId] = useState<string | null>(null)
  // Niezakończony trening wraca po zamknięciu i ponownym otwarciu aplikacji.
  const active = useLiveQuery(
    () => db.workouts.filter((w) => w.finishedAt === null && w.deletedAt === null).first(),
    [],
    'loading' as const,
  )
  if (active === 'loading') return null
  if (summaryId) return <Summary workoutId={summaryId} onDone={() => setSummaryId(null)} />
  if (active) return <WorkoutScreen workout={active} onFinished={setSummaryId} />
  return <Home />
}
