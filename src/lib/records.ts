import { db, type WorkoutSet } from '../db'

// Szacowany ciężar maksymalny na 1 powtórzenie (wzór Epleya).
export const e1rm = (s: Pick<WorkoutSet, 'weightKg' | 'reps'>) =>
  s.reps <= 0 || s.weightKg <= 0 ? 0 : s.reps === 1 ? s.weightKg : s.weightKg * (1 + s.reps / 30)

export const best = (sets: WorkoutSet[]) =>
  sets.reduce<WorkoutSet | null>((b, s) => (!b || e1rm(s) > e1rm(b) ? s : b), null)

// Serie z treningów, które nie zostały usunięte.
export async function liveSets(filter?: (s: WorkoutSet) => boolean) {
  const deleted = new Set((await db.workouts.filter((w) => !!w.deletedAt).primaryKeys()) as string[])
  return (await db.workoutSets.toArray()).filter((s) => !s.deletedAt && !deleted.has(s.workoutId) && (!filter || filter(s)))
}

// Najlepszy wynik ćwiczenia przed danym treningiem.
export function bestBefore(all: WorkoutSet[], exerciseId: string, workoutId: string, before: number) {
  return Math.max(0, ...all.filter((s) => s.exerciseId === exerciseId && s.workoutId !== workoutId && s.doneAt < before).map(e1rm))
}

// Serie, które pobiły dotychczasowy rekord (każda kolejna musi pobić też poprzednią z tego treningu).
export function prSetIds(all: WorkoutSet[], workoutSets: WorkoutSet[], workoutId: string, startedAt: number) {
  const ids = new Set<string>()
  const byEx = new Map<string, WorkoutSet[]>()
  for (const s of workoutSets) byEx.set(s.exerciseId, [...(byEx.get(s.exerciseId) ?? []), s])
  for (const [exId, sets] of byEx) {
    let bar = bestBefore(all, exId, workoutId, startedAt)
    if (bar === 0) continue // pierwszy raz to jeszcze nie rekord
    for (const s of [...sets].sort((a, b) => a.doneAt - b.doneAt)) {
      if (e1rm(s) > bar + 1e-9) { ids.add(s.id); bar = e1rm(s) }
    }
  }
  return ids
}
