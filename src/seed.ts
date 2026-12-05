import { base, db, type Exercise, type Muscle } from './db'

// Przykładowy plan na etap 1. Pełna baza ćwiczeń i edytor planów przyjdą w etapie 2.
const EX: [string, string, Muscle, Muscle[]][] = [
  ['przysiad', 'Przysiad ze sztangą', 'czworoglowe', ['posladki', 'dwuglowe']],
  ['wyciskanie', 'Wyciskanie sztangi leżąc', 'klatka', ['triceps', 'barki']],
  ['wioslowanie', 'Wiosłowanie sztangą', 'plecy', ['biceps']],
  ['mc-rumunski', 'Martwy ciąg rumuński', 'dwuglowe', ['posladki', 'plecy']],
  ['zolnierskie', 'Wyciskanie żołnierskie', 'barki', ['triceps']],
  ['podciaganie', 'Podciąganie nachwytem', 'plecy', ['biceps']],
  ['uginanie', 'Uginanie ramion z hantlami', 'biceps', ['przedramiona']],
  ['prostowanie', 'Prostowanie ramion na wyciągu', 'triceps', []],
]

const DAYS: { name: string; items: [string, number, number, number, number][] }[] = [
  {
    name: 'Dzień A',
    items: [
      ['przysiad', 4, 6, 8, 180],
      ['wyciskanie', 4, 6, 8, 150],
      ['wioslowanie', 3, 8, 10, 120],
      ['uginanie', 3, 10, 12, 90],
    ],
  },
  {
    name: 'Dzień B',
    items: [
      ['mc-rumunski', 3, 8, 10, 150],
      ['zolnierskie', 4, 6, 8, 120],
      ['podciaganie', 3, 6, 10, 120],
      ['prostowanie', 3, 10, 12, 90],
    ],
  },
]

export async function seedIfEmpty() {
  if ((await db.plans.count()) > 0) return
  await db.transaction('rw', [db.exercises, db.plans, db.planDays, db.planExercises], async () => {
    const ids: Record<string, string> = {}
    const exercises: Exercise[] = EX.map(([key, name, primaryMuscle, secondaryMuscles]) => {
      const row = { ...base(), name, primaryMuscle, secondaryMuscles, weightStep: 2.5 }
      ids[key] = row.id
      return row
    })
    await db.exercises.bulkAdd(exercises)
    const plan = { ...base(), name: 'Plan przykładowy', kind: 'silownia' as const, active: true }
    await db.plans.add(plan)
    for (const [i, day] of DAYS.entries()) {
      const pd = { ...base(), planId: plan.id, name: day.name, order: i }
      await db.planDays.add(pd)
      await db.planExercises.bulkAdd(
        day.items.map(([key, sets, repsMin, repsMax, restSec], order) => ({
          ...base(), planDayId: pd.id, exerciseId: ids[key], order, sets, repsMin, repsMax, restSec,
        })),
      )
    }
  })
}
