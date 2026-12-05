import type { PlanExercise, WorkoutSet } from '../db'

export interface Suggestion {
  weightKg: number
  reps: number
  progressed: boolean // proponujemy podniesienie ciężaru
}

// Podwójna progresja: jeśli ostatnio we wszystkich seriach z planu zrobiono
// górną granicę zakresu powtórzeń, proponujemy ciężar + krok ćwiczenia.
export function lastTimeHitTop(plan: PlanExercise, last: WorkoutSet[]) {
  if (last.length < plan.sets) return false
  const working = last.slice(0, plan.sets)
  const w = working[0].weightKg
  return working.every((s) => s.reps >= plan.repsMax && s.weightKg >= w)
}

export function suggest(
  plan: PlanExercise,
  step: number,
  current: WorkoutSet[], // serie tego ćwiczenia w bieżącym treningu
  last: WorkoutSet[], // serie tego ćwiczenia z poprzedniego treningu
): Suggestion {
  const idx = current.length // indeks kolejnej serii (od 0)
  const progressed = last.length > 0 && lastTimeHitTop(plan, last)
  const ref = last[idx] ?? last.at(-1)

  if (current.length > 0) {
    const prev = current.at(-1)!
    const reps = progressed ? plan.repsMin : (ref?.reps ?? prev.reps)
    return { weightKg: prev.weightKg, reps, progressed }
  }
  if (ref) {
    if (progressed) return { weightKg: last[0].weightKg + step, reps: plan.repsMin, progressed }
    return { weightKg: ref.weightKg, reps: ref.reps, progressed }
  }
  return { weightKg: 0, reps: plan.repsMax, progressed: false }
}
