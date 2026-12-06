import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db'
import { set, workout } from '../test/factory'
import { best, bestBefore, e1rm, liveSets, prSetIds } from './records'

describe('e1rm (Epley)', () => {
  it('ciężar × (1 + powt./30)', () => expect(e1rm({ weightKg: 60, reps: 8 })).toBeCloseTo(76))
  it('1 powtórzenie = sam ciężar', () => expect(e1rm({ weightKg: 100, reps: 1 })).toBe(100))
  it('0 kg albo 0 powt. = 0', () => {
    expect(e1rm({ weightKg: 0, reps: 10 })).toBe(0)
    expect(e1rm({ weightKg: 50, reps: 0 })).toBe(0)
  })
})

describe('best i bestBefore', () => {
  it('best wybiera najwyższy e1RM, nie najcięższą serię', () => {
    const a = set('x', 60, 10), b = set('x', 70, 5), c = set('x', 65, 8) // 80, 81,7, 82,3
    expect(best([a, b, c])).toBe(c)
  })
  it('best z pustej listy', () => expect(best([])).toBeNull())
  it('bestBefore pomija bieżący trening, inne ćwiczenia i późniejsze serie', () => {
    const all = [set('x', 60, 10, 1, 'w1'), set('x', 100, 1, 5, 'w2'), set('y', 200, 5, 1, 'w1'), set('x', 120, 1, 9, 'w3')]
    expect(bestBefore(all, 'x', 'w2', 8)).toBeCloseTo(80)
    expect(bestBefore(all, 'x', 'w9', 8)).toBe(100)
    expect(bestBefore(all, 'z', 'w9', 8)).toBe(0)
  })
})

describe('prSetIds', () => {
  it('rekord tylko gdy pobija historię, kolejne muszą pobić poprzedni', () => {
    const old = [set('x', 60, 10, 1, 'w1')] // 80
    const a = set('x', 62.5, 10, 11, 'w2') // 83,3 rekord
    const b = set('x', 62.5, 9, 12, 'w2') // 81,25 nie
    const c = set('x', 65, 10, 13, 'w2') // 86,7 rekord
    const ids = prSetIds([...old, a, b, c], [a, b, c], 'w2', 10)
    expect([...ids]).toEqual([a.id, c.id])
  })
  it('pierwszy raz ćwiczenie to jeszcze nie rekord', () => {
    const a = set('x', 60, 10, 11, 'w2')
    expect(prSetIds([a], [a], 'w2', 10).size).toBe(0)
  })
})

describe('liveSets (IndexedDB)', () => {
  beforeEach(async () => { await db.workouts.clear(); await db.workoutSets.clear() })
  it('pomija usunięte serie i serie z usuniętych treningów', async () => {
    const gone = { ...workout('w2', 1), deletedAt: 5 }
    await db.workouts.bulkAdd([workout('w1', 1), gone])
    const keep = set('x', 60, 10, 1, 'w1')
    await db.workoutSets.bulkAdd([keep, { ...set('x', 60, 10, 1, 'w1'), deletedAt: 3 }, set('x', 60, 10, 1, 'w2')])
    expect((await liveSets()).map((s) => s.id)).toEqual([keep.id])
    expect(await liveSets((s) => s.exerciseId === 'y')).toEqual([])
  })
})
