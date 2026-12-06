import { describe, expect, it } from 'vitest'
import { at } from '../test/factory'
import { addWeeks, daysBetween, startOfDay, toInput, weekStart } from './dates'

describe('dates', () => {
  it('startOfDay i toInput', () => {
    expect(startOfDay(at(2026, 12, 6, 18, 40))).toBe(at(2026, 12, 6, 0))
    expect(toInput(at(2026, 3, 5))).toBe('2026-03-05')
  })
  it('weekStart: poniedziałek 00:00, także dla niedzieli', () => {
    expect(weekStart(at(2026, 12, 6))).toBe(at(2026, 11, 30, 0)) // niedziela
    expect(weekStart(at(2026, 11, 30, 0))).toBe(at(2026, 11, 30, 0)) // poniedziałek
    expect(weekStart(at(2026, 12, 2))).toBe(at(2026, 11, 30, 0))
  })
  it('addWeeks przez zmianę czasu zostaje o północy', () => {
    expect(addWeeks(at(2026, 3, 23, 0), 1)).toBe(at(2026, 3, 30, 0))
    expect(addWeeks(at(2026, 10, 26, 0), -1)).toBe(at(2026, 10, 19, 0))
  })
  it('daysBetween liczy dni kalendarzowe, także przez zmianę czasu', () => {
    expect(daysBetween(at(2026, 12, 5, 23), at(2026, 12, 6, 1))).toBe(1)
    expect(daysBetween(at(2026, 12, 6, 1), at(2026, 12, 6, 23))).toBe(0)
    expect(daysBetween(at(2026, 3, 28), at(2026, 3, 30))).toBe(2)
  })
})
