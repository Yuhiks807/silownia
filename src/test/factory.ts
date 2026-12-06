import type { Exercise, Goal, Measurement, Muscle, PlanExercise, Run, Workout, WorkoutSet } from '../db'
import type { DataSet } from '../lib/stats'

// Małe fabryki danych do testów: tylko pola istotne w danym teście.
const row = (id: string) => ({ id, ownerId: 'me', updatedAt: 0, deletedAt: null })

export const ex = (id: string, primaryMuscle: Muscle, secondaryMuscles: Muscle[] = []): Exercise =>
  ({ ...row(id), name: id, primaryMuscle, secondaryMuscles, weightStep: 2.5 })

export const plan = (sets: number, repsMin: number, repsMax: number): PlanExercise =>
  ({ ...row('pe'), planDayId: 'd', exerciseId: 'x', order: 0, sets, repsMin, repsMax, restSec: 120 })

let n = 0
export const set = (exerciseId: string, weightKg: number, reps: number, doneAt = 0, workoutId = 'w1'): WorkoutSet =>
  ({ ...row(`s${++n}`), workoutId, exerciseId, setIndex: 1, weightKg, reps, doneAt })

export const workout = (id: string, startedAt: number, finishedAt: number | null = startedAt + 3600e3): Workout =>
  ({ ...row(id), planDayId: null, startedAt, finishedAt, note: '' })

export const run = (date: number, distanceM: number, durationS: number): Run =>
  ({ ...row(`r${++n}`), date, distanceM, durationS, note: '', planDayId: null })

export const measure = (date: number, weightKg: number | null): Measurement =>
  ({ ...row(`m${++n}`), date, weightKg, waistCm: null, chestCm: null, hipsCm: null, armCm: null, thighCm: null })

export const goal = (g: Partial<Goal> & Pick<Goal, 'kind' | 'target'>): Goal =>
  ({ ...row(`g${++n}`), exerciseId: null, reps: null, start: null, ...g })

export const dataset = (d: Partial<DataSet>): DataSet => ({
  exercises: new Map(), workouts: [], sets: [], runs: [], measurements: [], goals: [], ...d,
})

// Data lokalna (miesiące od 1).
export const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime()
