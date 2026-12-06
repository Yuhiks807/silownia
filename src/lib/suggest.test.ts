import { describe, expect, it } from 'vitest'
import { plan, set } from '../test/factory'
import { lastTimeHitTop, suggest } from './suggest'

const p = plan(3, 8, 12)
const sets = (w: number, ...reps: number[]) => reps.map((r) => set('x', w, r))

describe('lastTimeHitTop', () => {
  it('wszystkie serie z górą zakresu', () => expect(lastTimeHitTop(p, sets(60, 12, 12, 12))).toBe(true))
  it('jedna seria poniżej góry', () => expect(lastTimeHitTop(p, sets(60, 12, 11, 12))).toBe(false))
  it('za mało serii', () => expect(lastTimeHitTop(p, sets(60, 12, 12))).toBe(false))
  it('dodatkowe serie ponad plan nie przeszkadzają', () => expect(lastTimeHitTop(p, sets(60, 12, 12, 12, 6))).toBe(true))
  it('lżejsza seria w środku się nie liczy', () => expect(lastTimeHitTop(p, [...sets(60, 12), ...sets(55, 12, 12)])).toBe(false))
})

describe('suggest', () => {
  it('pierwszy raz: 0 kg i góra zakresu', () => {
    expect(suggest(p, 2.5, [], [])).toEqual({ weightKg: 0, reps: 12, progressed: false })
  })
  it('bez progresji: to samo co ostatnio, seria po serii', () => {
    const last = sets(60, 10, 9, 8)
    expect(suggest(p, 2.5, [], last)).toEqual({ weightKg: 60, reps: 10, progressed: false })
    expect(suggest(p, 2.5, sets(60, 10), last)).toEqual({ weightKg: 60, reps: 9, progressed: false })
  })
  it('progresja: ciężar + krok i dół zakresu', () => {
    const last = sets(60, 12, 12, 12)
    expect(suggest(p, 2.5, [], last)).toEqual({ weightKg: 62.5, reps: 8, progressed: true })
    expect(suggest(p, 5, [], last).weightKg).toBe(65)
  })
  it('kolejna seria bierze ciężar z dzisiejszej poprzedniej', () => {
    expect(suggest(p, 2.5, sets(57.5, 8), sets(60, 12, 12, 12))).toEqual({ weightKg: 57.5, reps: 8, progressed: true })
  })
  it('więcej serii niż ostatnio: powtarza ostatnią', () => {
    expect(suggest(p, 2.5, sets(60, 10, 9, 8), sets(60, 10, 9, 8)).reps).toBe(8)
  })
})
