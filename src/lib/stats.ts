import { db, type Exercise, type Goal, type Measurement, type Muscle, type BodyField, type Run, type Workout, type WorkoutSet } from '../db'
import { best, e1rm } from './records'

// Te same dane w jednym kształcie: moje (z Dexie) albo partnera (z tabeli partner, tylko do odczytu).
export interface DataSet {
  exercises: Map<string, Exercise>
  workouts: Workout[] // zakończone, nieusunięte
  sets: WorkoutSet[] // prawdziwe serie z tych treningów
  runs: Run[]
  measurements: Measurement[] // od najstarszego
  goals: Goal[]
}

function build(exercises: Exercise[], workouts: Workout[], sets: WorkoutSet[], runs: Run[], measurements: Measurement[], goals: Goal[]): DataSet {
  const ws = workouts.filter((w) => !w.deletedAt && w.finishedAt)
  const ids = new Set(ws.map((w) => w.id))
  return {
    exercises: new Map(exercises.map((e) => [e.id, e])),
    workouts: ws,
    sets: sets.filter((s) => !s.deletedAt && ids.has(s.workoutId) && s.weightKg > 0 && s.reps > 0),
    runs: runs.filter((r) => !r.deletedAt && r.distanceM > 0 && r.durationS > 0),
    measurements: measurements.filter((m) => !m.deletedAt).sort((a, b) => a.date - b.date || a.updatedAt - b.updatedAt),
    goals: goals.filter((g) => !g.deletedAt).sort((a, b) => a.updatedAt - b.updatedAt),
  }
}

export async function loadMine(): Promise<DataSet> {
  return build(await db.exercises.toArray(), await db.workouts.toArray(), await db.workoutSets.toArray(), await db.runs.toArray(),
    await db.measurements.toArray(), await db.goals.toArray())
}

export async function loadPartner(partnerId: string): Promise<DataSet> {
  const rows = (await db.partner.where('ownerId').equals(partnerId).toArray()).filter((r) => !r.deletedAt)
  const of = <T,>(tbl: string) => rows.filter((r) => r.tbl === tbl).map((r) => r.data as unknown as T)
  // Wbudowane ćwiczenia mają te same id u obojga, więc moje uzupełniają braki.
  const mine = await db.exercises.toArray()
  const theirs = of<Exercise>('exercises')
  const known = new Set(theirs.map((e) => e.id))
  return build([...theirs, ...mine.filter((e) => !known.has(e.id))], of<Workout>('workouts'), of<WorkoutSet>('workoutSets'), of<Run>('runs'),
    of<Measurement>('measurements'), of<Goal>('goals'))
}

export interface Session { workoutId: string; at: number; top: WorkoutSet; value: number }

// Najlepsza seria z każdego treningu danego ćwiczenia, od najstarszego.
export function sessions(ds: DataSet, exerciseId: string): Session[] {
  const by = new Map<string, WorkoutSet[]>()
  for (const s of ds.sets) if (s.exerciseId === exerciseId) by.set(s.workoutId, [...(by.get(s.workoutId) ?? []), s])
  return [...by.entries()]
    .map(([workoutId, ss]) => { const top = best(ss)!; return { workoutId, at: Math.min(...ss.map((s) => s.doneAt)), top, value: e1rm(top) } })
    .sort((a, b) => a.at - b.at)
}

export interface ExerciseStats { ex: Exercise; top: WorkoutSet; heaviest: WorkoutSet; sessions: Session[] }

export function exerciseStats(ds: DataSet): ExerciseStats[] {
  const ids = [...new Set(ds.sets.map((s) => s.exerciseId))]
  return ids.flatMap((id) => {
    const ex = ds.exercises.get(id)
    if (!ex) return []
    const mine = ds.sets.filter((s) => s.exerciseId === id)
    const heaviest = mine.reduce((h, s) => (s.weightKg > h.weightKg ? s : h))
    return [{ ex, top: best(mine)!, heaviest, sessions: sessions(ds, id) }]
  }).sort((a, b) => a.ex.name.localeCompare(b.ex.name, 'pl'))
}

// Poniedziałek 00:00 tygodnia, w którym jest `ms`.
export function weekStart(ms: number) {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}
export const addWeeks = (ms: number, n: number) => { const d = new Date(ms); d.setDate(d.getDate() + n * 7); return d.getTime() }

// Serie na partię w tygodniu: mięsień główny liczy się jako 1, pomocniczy jako 0,5.
export function weeklyVolume(ds: DataSet, from: number): { muscle: Muscle; sets: number }[] {
  const to = addWeeks(from, 1)
  const out = new Map<Muscle, number>()
  for (const s of ds.sets) {
    if (s.doneAt < from || s.doneAt >= to) continue
    const ex = ds.exercises.get(s.exerciseId)
    if (!ex) continue
    out.set(ex.primaryMuscle, (out.get(ex.primaryMuscle) ?? 0) + 1)
    for (const m of ex.secondaryMuscles ?? []) out.set(m, (out.get(m) ?? 0) + 0.5)
  }
  return [...out.entries()].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets)
}

// Przyrost: forma teraz (najlepszy z 3 ostatnich treningów) względem pierwszego treningu.
export function growth(ss: Session[]): number | null {
  if (ss.length < 2 || ss[0].value <= 0) return null
  const now = Math.max(...ss.slice(-3).map((s) => s.value))
  return now / ss[0].value - 1
}

export interface Comparison { ex: Exercise; me: number | null; partner: number | null }

// Ćwiczenia robione przez oboje, z przyrostem w %.
export function compare(me: DataSet, partner: DataSet): Comparison[] {
  const mine = new Set(me.sets.map((s) => s.exerciseId))
  const both = [...new Set(partner.sets.map((s) => s.exerciseId))].filter((id) => mine.has(id))
  return both.flatMap((id) => {
    const ex = me.exercises.get(id) ?? partner.exercises.get(id)
    return ex ? [{ ex, me: growth(sessions(me, id)), partner: growth(sessions(partner, id)) }] : []
  }).sort((a, b) => a.ex.name.localeCompare(b.ex.name, 'pl'))
}

export const average = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

export const fmtPct = (x: number | null) =>
  x === null ? '–' : `${x >= 0 ? '+' : '−'}${Math.abs(Math.round(x * 100))}%`

// Ostatnia zmierzona wartość pola (np. masa ciała).
export function latest(ms: Measurement[], field: BodyField) {
  for (let i = ms.length - 1; i >= 0; i--) { const v = ms[i][field]; if (v != null && v > 0) return { value: v, at: ms[i].date } }
  return null
}
export const series = (ms: Measurement[], field: BodyField) =>
  ms.flatMap((m) => (m[field] != null && m[field]! > 0 ? [{ at: m.date, value: m[field]! }] : []))

export interface GoalState { progress: number; reached: boolean; current: number | null; detail?: WorkoutSet }

// Jak daleko do celu (0–1) i czy już osiągnięty.
export function goalState(g: Goal, ds: DataSet): GoalState {
  if (g.kind === 'lift') {
    const sets = ds.sets.filter((s) => s.exerciseId === g.exerciseId)
    const reps = g.reps ?? 1
    const hit = sets.find((s) => s.weightKg >= g.target && s.reps >= reps)
    const top = best(sets)
    const goal = e1rm({ weightKg: g.target, reps })
    const progress = hit ? 1 : top && goal > 0 ? Math.min(0.99, e1rm(top) / goal) : 0
    return { progress, reached: !!hit, current: top ? e1rm(top) : null, detail: hit ?? top ?? undefined }
  }
  if (g.kind === 'run') {
    const longest = Math.max(0, ...ds.runs.map((r) => r.distanceM))
    return { progress: Math.min(1, longest / g.target), reached: longest >= g.target, current: longest || null }
  }
  const now = latest(ds.measurements, 'weightKg')?.value ?? null
  if (now === null) return { progress: 0, reached: false, current: null }
  const start = g.start ?? now
  const down = start >= g.target
  const reached = down ? now <= g.target : now >= g.target
  const span = Math.abs(start - g.target)
  const progress = reached ? 1 : span > 0 ? Math.max(0, Math.min(0.99, (down ? start - now : now - start) / span)) : 0
  return { progress, reached, current: now }
}
