import { describe, expect, it } from 'vitest'
import { digitsToSeconds, fmtClock, fmtDigits, fmtDuration, fmtKg, fmtKm, fmtPace, fmtRunTime, parseDec, parseKg, r05, secondsToDigits } from './format'

describe('ciężar', () => {
  it('fmtKg: całe liczby bez przecinka, ułamki z przecinkiem', () => {
    expect(fmtKg(60)).toBe('60')
    expect(fmtKg(62.5)).toBe('62,5')
    expect(fmtKg(61.25)).toBe('61,25')
    expect(fmtKg(0)).toBe('0')
  })
  it('parseKg: przecinek, kropka, śmieci i krok 0,25', () => {
    expect(parseKg('62,5')).toBe(62.5)
    expect(parseKg('62.5 kg')).toBe(62.5)
    expect(parseKg('61,1')).toBe(61)
    expect(parseKg('61,2')).toBe(61.25)
    expect(parseKg('')).toBe(0)
    expect(parseKg('abc')).toBe(0)
  })
  it('r05: zaokrągla do 0,5', () => {
    expect(r05(80.2)).toBe(80)
    expect(r05(80.3)).toBe(80.5)
    expect(r05(80.76)).toBe(81)
  })
})

describe('czas', () => {
  it('fmtClock: m:ss, a od godziny h:mm:ss', () => {
    expect(fmtClock(0)).toBe('0:00')
    expect(fmtClock(65_000)).toBe('1:05')
    expect(fmtClock(3_725_000)).toBe('1:02:05')
    expect(fmtClock(-5000)).toBe('0:00')
  })
  it('fmtDuration: minuty, a od godziny h mm', () => {
    expect(fmtDuration(45 * 60e3)).toBe('45 min')
    expect(fmtDuration(65 * 60e3)).toBe('1 h 05')
  })
  it('fmtRunTime: sekundy biegu', () => {
    expect(fmtRunTime(1660)).toBe('27:40')
    expect(fmtRunTime(3912)).toBe('1:05:12')
  })
})

describe('bieg', () => {
  it('fmtKm: do 0,01 km bez zbędnych zer', () => {
    expect(fmtKm(5000)).toBe('5')
    expect(fmtKm(5250)).toBe('5,25')
    expect(fmtKm(10100)).toBe('10,1')
    expect(fmtKm(21097)).toBe('21,1')
  })
  it('fmtPace: min/km, a przy braku danych kreski', () => {
    expect(fmtPace(5000, 1500)).toBe('5:00')
    expect(fmtPace(10000, 3190)).toBe('5:19')
    expect(fmtPace(0, 100)).toBe('–:––')
    expect(fmtPace(1000, 0)).toBe('–:––')
  })
  it('digitsToSeconds: cyfry jak na stoperze', () => {
    expect(digitsToSeconds('4530')).toBe(45 * 60 + 30)
    expect(digitsToSeconds('13015')).toBe(3600 + 30 * 60 + 15)
    expect(digitsToSeconds('')).toBe(0)
  })
  it('secondsToDigits i digitsToSeconds są odwrotne', () => {
    for (const s of [5, 59, 60, 2730, 3600, 5415, 36000]) expect(digitsToSeconds(secondsToDigits(s))).toBe(s)
    expect(secondsToDigits(2730)).toBe('4530')
    expect(secondsToDigits(5415)).toBe('13015')
  })
  it('fmtDigits: podgląd wpisywanego czasu', () => {
    expect(fmtDigits('')).toBe('0:00')
    expect(fmtDigits('5')).toBe('0:05')
    expect(fmtDigits('4530')).toBe('45:30')
    expect(fmtDigits('13015')).toBe('1:30:15')
  })
})

describe('parseDec', () => {
  it('liczba z dokładnością 0,1, pusty tekst i zero to brak wartości', () => {
    expect(parseDec('82,46')).toBe(82.5)
    expect(parseDec('82.4')).toBe(82.4)
    expect(parseDec('')).toBeNull()
    expect(parseDec('  ')).toBeNull()
    expect(parseDec('0')).toBeNull()
  })
})
