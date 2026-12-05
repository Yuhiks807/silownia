import Dexie, { type EntityTable } from 'dexie'

// Każdy wiersz ma pola potrzebne później do synchronizacji z Supabase.
interface Row {
  id: string
  ownerId: string
  updatedAt: number
  deletedAt: number | null
}

export type Muscle =
  | 'klatka' | 'plecy' | 'barki' | 'biceps' | 'triceps' | 'przedramiona'
  | 'czworoglowe' | 'dwuglowe' | 'posladki' | 'lydki' | 'brzuch'

export interface Exercise extends Row {
  name: string
  primaryMuscle: Muscle
  secondaryMuscles: Muscle[]
  weightStep: number // kg
}

export interface Plan extends Row {
  name: string
  kind: 'silownia' | 'bieg'
  active: boolean
}

export interface PlanDay extends Row {
  planId: string
  name: string
  order: number
}

export interface PlanExercise extends Row {
  planDayId: string
  exerciseId: string
  order: number
  sets: number
  repsMin: number
  repsMax: number
  restSec: number
}

export interface Workout extends Row {
  planDayId: string | null
  startedAt: number
  finishedAt: number | null
  note: string
}

export interface WorkoutSet extends Row {
  workoutId: string
  exerciseId: string
  setIndex: number // 1, 2, 3...
  weightKg: number
  reps: number
  doneAt: number
}

export interface PlanRun extends Row {
  planDayId: string
  description: string
  targetDistanceM: number | null
  targetDurationS: number | null
}

export interface Run extends Row {
  date: number // początek biegu (ms)
  distanceM: number
  durationS: number
  note: string
  planDayId: string | null
}

// Pomiar ciała. Puste pole = nie mierzone tego dnia.
export interface Measurement extends Row {
  date: number
  weightKg: number | null
  waistCm: number | null
  chestCm: number | null
  hipsCm: number | null
  armCm: number | null
  thighCm: number | null
}
export type BodyField = 'weightKg' | 'waistCm' | 'chestCm' | 'hipsCm' | 'armCm' | 'thighCm'

// Cel: ciężar w ćwiczeniu (ciężar × powtórzenia), masa ciała albo dystans jednego biegu.
export interface Goal extends Row {
  kind: 'lift' | 'body' | 'run'
  exerciseId: string | null // dla 'lift'
  target: number // kg (lift, body) albo metry (run)
  reps: number | null // dla 'lift'
  start: number | null // masa ciała w chwili ustawienia celu (kierunek: chudnięcie lub przybieranie)
}

// Kopia danych partnera (tylko do odczytu), pobrana z Supabase.
export interface PartnerRow {
  key: string // tbl:id
  tbl: string
  id: string
  ownerId: string
  data: Record<string, unknown>
  updatedAt: number
  deletedAt: number | null
}

export const db = new Dexie('silownia') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  plans: EntityTable<Plan, 'id'>
  planDays: EntityTable<PlanDay, 'id'>
  planExercises: EntityTable<PlanExercise, 'id'>
  workouts: EntityTable<Workout, 'id'>
  workoutSets: EntityTable<WorkoutSet, 'id'>
  planRuns: EntityTable<PlanRun, 'id'>
  runs: EntityTable<Run, 'id'>
  partner: EntityTable<PartnerRow, 'key'>
  measurements: EntityTable<Measurement, 'id'>
  goals: EntityTable<Goal, 'id'>
}

db.version(1).stores({
  exercises: 'id, name',
  plans: 'id',
  planDays: 'id, planId',
  planExercises: 'id, planDayId',
  workouts: 'id, startedAt, finishedAt, planDayId',
  workoutSets: 'id, workoutId, exerciseId, doneAt',
})

db.version(2).stores({
  planRuns: 'id, planDayId',
  runs: 'id, date, planDayId',
})

db.version(3).stores({
  partner: 'key, tbl, ownerId',
})

db.version(4).stores({
  measurements: 'id, date',
  goals: 'id',
})

// Do etapu 5 (para i logowanie) wszystko należy do lokalnego profilu.
export const LOCAL_OWNER = 'local'

export const uid = () => crypto.randomUUID()

export const base = () => ({
  id: uid(),
  ownerId: LOCAL_OWNER,
  updatedAt: Date.now(),
  deletedAt: null,
})
