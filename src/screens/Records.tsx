import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import GoalsBody from '../components/GoalsBody'
import ProgressChart from '../components/ProgressChart'
import TabBar from '../components/TabBar'
import WeekVolume from '../components/WeekVolume'
import { db } from '../db'
import { muscleLabel } from '../exercises'
import { fmtKg, fmtKm, fmtPace, fmtRunTime } from '../lib/format'
import type { Nav } from '../lib/nav'
import { e1rm } from '../lib/records'
import { exerciseStats, fmtPct, growth, loadMine, loadPartner } from '../lib/stats'
import { getPair, usePairVersion } from '../sync'
import { t } from '../texts'

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })
const r05 = (x: number) => Math.round(x * 2) / 2
const WHO_KEY = 'silownia.progressWho'

export default function Records({ nav }: { nav: Nav }) {
  usePairVersion()
  const partner = getPair().partner
  const [open, setOpen] = useState<string | null>(null)
  const [who, setWho] = useState<'me' | 'partner'>(() => (partner && localStorage.getItem(WHO_KEY) === 'partner' ? 'partner' : 'me'))
  const showPartner = who === 'partner' && !!partner
  const pick = (w: 'me' | 'partner') => { setWho(w); setOpen(null); localStorage.setItem(WHO_KEY, w) }

  // Dexie odświeża ten widok po każdej zmianie (także po pobraniu danych partnera).
  const ds = useLiveQuery(async () => {
    await db.partner.count() // śledzenie tabeli partnera
    return showPartner ? loadPartner(partner!.id) : loadMine()
  }, [showPartner, partner?.id])

  const rows = ds ? exerciseStats(ds) : undefined
  const running = (() => {
    const runs = ds?.runs
    if (!runs?.length) return null
    const longest = runs.reduce((a, b) => (b.distanceM > a.distanceM ? b : a))
    const paced = runs.filter((r) => r.distanceM >= 1000)
    const fastest = paced.length ? paced.reduce((a, b) => (b.durationS / b.distanceM < a.durationS / a.distanceM ? b : a)) : null
    const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0)
    const month = runs.filter((r) => r.date >= m0.getTime())
    return { longest, fastest, monthM: month.reduce((s, r) => s + r.distanceM, 0), monthN: month.length }
  })()

  return (
    <main className="screen">
      <header className="topbar"><span className="label">{t.tabRecords}</span>{showPartner && <span className="label muted">{t.readOnly}</span>}</header>
      {partner && (
        <div className="segment">
          <button className={who === 'me' ? 'on' : ''} onClick={() => pick('me')}>{t.you}</button>
          <button className={showPartner ? 'on' : ''} onClick={() => pick('partner')}>{partner.name}</button>
        </div>
      )}
      <div className="scroll">
        {ds && <GoalsBody ds={ds} partner={showPartner} nav={nav} />}
        {ds && <><h2 className="month label muted">{t.volume}</h2><WeekVolume key={who} ds={ds} /></>}
        {rows?.length === 0 && !running && <p className="empty label muted">{showPartner ? t.partnerNoRecords : t.noRecords}</p>}
        {running && (
          <>
            <h2 className="month label muted">{t.running}</h2>
            <div className="run-recs">
              <div>
                <span className="label muted">{t.longestRun}</span>
                <span className="stat">{fmtKm(running.longest.distanceM)}<small>km</small></span>
                <span className="label muted">{fmtRunTime(running.longest.durationS)} · {fmtDate(running.longest.date)}</span>
              </div>
              <div>
                <span className="label muted">{t.fastestPace}</span>
                <span className="stat">{running.fastest ? fmtPace(running.fastest.distanceM, running.fastest.durationS) : '–'}<small>/km</small></span>
                <span className="label muted">{running.fastest ? `${fmtKm(running.fastest.distanceM)} km · ${fmtDate(running.fastest.date)}` : t.fastestPaceHint}</span>
              </div>
              <div>
                <span className="label muted">{t.monthDistance}</span>
                <span className="stat">{fmtKm(running.monthM)}<small>km</small></span>
                <span className="label muted">{t.totalRuns(running.monthN)}</span>
              </div>
            </div>
          </>
        )}
        {rows && rows.length > 0 && <h2 className="month label muted rec-head"><span>{t.gym}</span><span>{t.e1rm}</span></h2>}
        <ul>
          {rows?.map(({ ex, top, heaviest, sessions }) => {
            const g = growth(sessions)
            return (
              <li key={ex.id} className={`rec${open === ex.id ? ' open' : ''}`}>
                <button className="rec-row" onClick={(e) => {
                  const li = e.currentTarget.parentElement
                  setOpen(open === ex.id ? null : ex.id)
                  if (open !== ex.id) setTimeout(() => li?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
                }}>
                  <span className="rec-main">
                    <span className="rec-name">{ex.name}</span>
                    <span className="label muted">{muscleLabel(ex.primaryMuscle)} · {fmtKg(top.weightKg)} × {top.reps} · {fmtDate(top.doneAt)}</span>
                  </span>
                  <span className="rec-side">
                    <span className="rec-val">{fmtKg(r05(e1rm(top)))}<small>kg</small></span>
                    {g !== null && <span className="label muted">{fmtPct(g)}</span>}
                  </span>
                </button>
                {open === ex.id && (
                  <div className="rec-more">
                    <ProgressChart data={sessions.map((s) => ({ at: s.at, value: s.value, note: `${fmtKg(s.top.weightKg)} × ${s.top.reps}` }))} />
                    <p className="label muted">{t.heaviest}: <span className="txt">{fmtKg(heaviest.weightKg)} × {heaviest.reps} · {fmtDate(heaviest.doneAt)}</span></p>
                    <p className="label muted">{t.sessions}</p>
                    <ul className="rec-sessions">
                      {[...sessions].reverse().slice(0, 6).map((s) => (
                        <li key={s.workoutId}>
                          <span className="label muted">{fmtDate(s.at)}</span>
                          <span>{fmtKg(s.top.weightKg)} × {s.top.reps}</span>
                          <span className="muted">{fmtKg(r05(s.value))}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="label muted hint">{t.e1rmHint} {t.growthHint}</p>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
      <TabBar current="records" nav={nav} />
    </main>
  )
}
