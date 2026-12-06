import { describe, expect, it } from 'vitest'
import { at, dataset, ex, goal, measure, run, set, workout } from '../test/factory'
import { average, compare, exerciseStats, fmtPct, goalState, growth, latest, loadMine, series, sessions, weeklyVolume, type Session } from './stats'
import { db } from '../db'

const sess = (...values: number[]): Session[] => values.map((value, i) => ({ workoutId: `w${i}`, at: i, top: set('x', value, 1), value }))

describe('growth', () => {
  it('za mało sesji albo zerowy start: brak', () => {
    expect(growth([])).toBeNull()
    expect(growth(sess(100))).toBeNull()
    expect(growth(sess(0, 50))).toBeNull()
  })
  it('najlepszy z 3 ostatnich względem pierwszego', () => {
    expect(growth(sess(100, 120, 105, 110, 115))).toBeCloseTo(0.15) // 120 już poza 3 ostatnimi
    expect(growth(sess(100, 90, 92, 95))).toBeCloseTo(-0.05)
    expect(growth(sess(100, 90))).toBe(0) // przy ≤ 3 sesjach pierwsza też jest wśród ostatnich
  })
})

describe('sessions i exerciseStats', () => {
  const bench = ex('bench', 'klatka', ['triceps', 'barki'])
  const ds = dataset({
    exercises: new Map([['bench', bench]]),
    sets: [set('bench', 60, 10, 5, 'w1'), set('bench', 65, 6, 6, 'w1'), set('bench', 62.5, 10, 20, 'w2')],
  })
  it('jedna sesja na trening, najlepsza seria, od najstarszej', () => {
    const ss = sessions(ds, 'bench')
    expect(ss.map((s) => s.workoutId)).toEqual(['w1', 'w2'])
    expect(ss[0].value).toBeCloseTo(80)
    expect(ss[0].at).toBe(5)
  })
  it('exerciseStats: rekord, najcięższa seria i sesje', () => {
    const [st] = exerciseStats(ds)
    expect(st.top.weightKg).toBe(62.5)
    expect(st.heaviest.weightKg).toBe(65)
    expect(st.sessions).toHaveLength(2)
  })
})

describe('weeklyVolume', () => {
  const ds = dataset({
    exercises: new Map([['bench', ex('bench', 'klatka', ['triceps', 'barki'])], ['row', ex('row', 'plecy', ['biceps'])]]),
    sets: [
      set('bench', 60, 10, at(2026, 11, 30)), set('bench', 60, 10, at(2026, 12, 2)),
      set('row', 50, 10, at(2026, 12, 6, 23, 59)),
      set('row', 50, 10, at(2026, 12, 7, 0, 0)), // już następny tydzień
      set('nieznane', 50, 10, at(2026, 12, 1)),
    ],
  })
  it('główny = 1, pomocniczy = 0,5, tylko w danym tygodniu, malejąco', () => {
    expect(weeklyVolume(ds, at(2026, 11, 30, 0))).toEqual([
      { muscle: 'klatka', sets: 2 },
      { muscle: 'triceps', sets: 1 },
      { muscle: 'barki', sets: 1 },
      { muscle: 'plecy', sets: 1 },
      { muscle: 'biceps', sets: 0.5 },
    ])
  })
  it('pusty tydzień', () => expect(weeklyVolume(ds, at(2026, 11, 23, 0))).toEqual([]))
})

describe('compare, average, fmtPct', () => {
  it('tylko ćwiczenia robione przez oboje', () => {
    const exs = new Map([['a', ex('a', 'klatka')], ['b', ex('b', 'plecy')]])
    const me = dataset({ exercises: exs, sets: [set('a', 50, 1, 1, 'w1'), set('a', 60, 1, 2, 'w2'), set('b', 50, 1, 1, 'w1')] })
    const her = dataset({ exercises: exs, sets: [set('a', 20, 1, 1, 'p1'), set('a', 30, 1, 2, 'p2')] })
    const c = compare(me, her)
    expect(c).toHaveLength(1)
    expect(c[0].me).toBeCloseTo(0.2)
    expect(c[0].partner).toBeCloseTo(0.5)
  })
  it('average pomija braki', () => {
    expect(average([0.1, null, 0.3])).toBeCloseTo(0.2)
    expect(average([null])).toBeNull()
  })
  it('fmtPct', () => {
    expect(fmtPct(0.153)).toBe('+15%')
    expect(fmtPct(-0.1)).toBe('−10%')
    expect(fmtPct(null)).toBe('–')
  })
})

describe('pomiary', () => {
  const ms = [measure(1, 85), measure(2, null), measure(3, 83.5), measure(4, null)]
  it('latest bierze ostatnią zmierzoną wartość', () => expect(latest(ms, 'weightKg')).toEqual({ value: 83.5, at: 3 }))
  it('series pomija puste dni', () => expect(series(ms, 'weightKg')).toEqual([{ at: 1, value: 85 }, { at: 3, value: 83.5 }]))
})

describe('goalState', () => {
  it('cel siłowy osiągnięty, gdy jest seria z ciężarem i powtórzeniami', () => {
    const ds = dataset({ sets: [set('bench', 80, 5), set('bench', 100, 3)] })
    const st = goalState(goal({ kind: 'lift', exerciseId: 'bench', target: 100, reps: 3 }), ds)
    expect(st.reached).toBe(true)
    expect(st.progress).toBe(1)
    expect(st.detail?.weightKg).toBe(100)
  })
  it('cel siłowy w trakcie: postęp z e1RM, nigdy 100% przed osiągnięciem', () => {
    const ds = dataset({ sets: [set('bench', 90, 5)] }) // e1RM 105
    const st = goalState(goal({ kind: 'lift', exerciseId: 'bench', target: 100, reps: 5 }), ds) // cel e1RM 116,7
    expect(st.reached).toBe(false)
    expect(st.progress).toBeCloseTo(0.9)
    const strong = dataset({ sets: [set('bench', 90, 8)] }) // e1RM 114 > cel 110, ale 100 × 3 nie zrobione
    const close = goalState(goal({ kind: 'lift', exerciseId: 'bench', target: 100, reps: 3 }), strong)
    expect(close.reached).toBe(false)
    expect(close.progress).toBe(0.99)
  })
  it('cel siłowy bez serii', () => {
    expect(goalState(goal({ kind: 'lift', exerciseId: 'bench', target: 100 }), dataset({})).progress).toBe(0)
  })
  it('cel biegowy: najdłuższy bieg', () => {
    const ds = dataset({ runs: [run(1, 5000, 1500), run(2, 8000, 2700)] })
    expect(goalState(goal({ kind: 'run', target: 10000 }), ds)).toMatchObject({ progress: 0.8, reached: false, current: 8000 })
    expect(goalState(goal({ kind: 'run', target: 8000 }), ds).reached).toBe(true)
  })
  it('masa ciała w dół', () => {
    const ds = dataset({ measurements: [measure(1, 90), measure(2, 86)] })
    expect(goalState(goal({ kind: 'body', target: 82, start: 90 }), ds)).toMatchObject({ progress: 0.5, reached: false, current: 86 })
    expect(goalState(goal({ kind: 'body', target: 86, start: 90 }), ds).reached).toBe(true)
  })
  it('masa ciała w górę i brak pomiarów', () => {
    const ds = dataset({ measurements: [measure(1, 62)] })
    expect(goalState(goal({ kind: 'body', target: 66, start: 60 }), ds).progress).toBeCloseTo(1 / 3)
    expect(goalState(goal({ kind: 'body', target: 66 }), dataset({}))).toMatchObject({ progress: 0, current: null })
  })
})

describe('loadMine (IndexedDB)', () => {
  it('bierze tylko zakończone, nieusunięte treningi i ich serie', async () => {
    await db.workouts.bulkPut([workout('done', 1), workout('open', 2, null), { ...workout('del', 3), deletedAt: 9 }])
    await db.workoutSets.bulkPut([set('x', 60, 10, 1, 'done'), set('x', 60, 10, 2, 'open'), set('x', 60, 10, 3, 'del')])
    const ds = await loadMine()
    expect(ds.workouts.map((w) => w.id)).toEqual(['done'])
    expect(ds.sets.map((s) => s.workoutId)).toEqual(['done'])
  })
})
