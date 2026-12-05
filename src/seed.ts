import { base, db, type Exercise } from './db'
import { BUILTIN } from './exercises'

export const SYSTEM_OWNER = 'system'

// Dodaje brakujące ćwiczenia z wbudowanej bazy. Bezpieczne przy każdym starcie.
async function ensureBuiltins() {
  const existing = await db.exercises.toArray()
  const byName = new Map(existing.map((e) => [e.name, e]))
  const toAdd: Exercise[] = []
  const toMark: string[] = []
  for (const [key, name, primaryMuscle, secondaryMuscles] of BUILTIN) {
    const found = byName.get(name)
    if (!found) {
      toAdd.push({ ...base(), id: `ex-${key}`, ownerId: SYSTEM_OWNER, name, primaryMuscle, secondaryMuscles, weightStep: 2.5 })
    } else if (found.ownerId !== SYSTEM_OWNER) {
      toMark.push(found.id)
    }
  }
  if (toAdd.length) await db.exercises.bulkAdd(toAdd)
  for (const id of toMark) await db.exercises.update(id, { ownerId: SYSTEM_OWNER })
}

// Przykładowy plan dla nowej instalacji.
const SAMPLE: { name: string; items: [string, number, number, number, number][] }[] = [
  {
    name: 'Dzień A',
    items: [
      ['Przysiad ze sztangą', 4, 6, 8, 180],
      ['Wyciskanie sztangi leżąc', 4, 6, 8, 150],
      ['Wiosłowanie sztangą', 3, 8, 10, 120],
      ['Uginanie ramion z hantlami', 3, 10, 12, 90],
    ],
  },
  {
    name: 'Dzień B',
    items: [
      ['Martwy ciąg rumuński', 3, 8, 10, 150],
      ['Wyciskanie żołnierskie', 4, 6, 8, 120],
      ['Podciąganie nachwytem', 3, 6, 10, 120],
      ['Prostowanie ramion na wyciągu', 3, 10, 12, 90],
    ],
  },
]

export async function seed() {
  await ensureBuiltins()
  if ((await db.plans.count()) > 0) return
  const exs = await db.exercises.toArray()
  const id = (name: string) => exs.find((e) => e.name === name)!.id
  await db.transaction('rw', [db.plans, db.planDays, db.planExercises], async () => {
    const plan = { ...base(), name: 'Plan przykładowy', kind: 'silownia' as const, active: true }
    await db.plans.add(plan)
    for (const [i, day] of SAMPLE.entries()) {
      const pd = { ...base(), planId: plan.id, name: day.name, order: i }
      await db.planDays.add(pd)
      await db.planExercises.bulkAdd(
        day.items.map(([name, sets, repsMin, repsMax, restSec], order) => ({
          ...base(), planDayId: pd.id, exerciseId: id(name), order, sets, repsMin, repsMax, restSec,
        })),
      )
    }
  })
}
