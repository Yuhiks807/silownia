import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Minus, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { base, db } from '../db'
import { digitsToSeconds, fmtDigits, fmtKm, fmtPace, secondsToDigits } from '../lib/format'
import type { Nav } from '../lib/nav'
import { useConfirm } from '../lib/useConfirm'
import { t } from '../texts'

const DAY = 864e5
const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
const toInput = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export default function RunEntry({ id, planDayId, nav }: { id?: string; planDayId?: string; nav: Nav }) {
  const confirm = useConfirm()
  const [distanceM, setDistanceM] = useState(5000)
  const [distDraft, setDistDraft] = useState<string | null>(null)
  const [digits, setDigits] = useState('')
  const [date, setDate] = useState(startOfDay(Date.now()))
  const [note, setNote] = useState('')
  const [loaded, setLoaded] = useState(!id && !planDayId)

  const ctx = useLiveQuery(async () => {
    const run = id ? await db.runs.get(id) : undefined
    const dayId = run?.planDayId ?? planDayId
    const day = dayId ? await db.planDays.get(dayId) : undefined
    const target = dayId ? (await db.planRuns.where('planDayId').equals(dayId).toArray()).find((r) => !r.deletedAt) : undefined
    return { run, day, target }
  }, [id, planDayId])

  // Wypełnij formularz raz: z zapisanego biegu albo z celu w planie.
  useEffect(() => {
    if (!ctx || loaded) return
    if (ctx.run) {
      setDistanceM(ctx.run.distanceM); setDigits(secondsToDigits(ctx.run.durationS))
      setDate(startOfDay(ctx.run.date)); setNote(ctx.run.note)
    } else if (ctx.target) {
      if (ctx.target.targetDistanceM) setDistanceM(ctx.target.targetDistanceM)
      if (ctx.target.targetDurationS) setDigits(secondsToDigits(ctx.target.targetDurationS))
      setNote(ctx.target.description)
    }
    setLoaded(true)
  }, [ctx, loaded])

  const durationS = digitsToSeconds(digits)
  const ok = distanceM > 0 && durationS > 0
  const stepDist = (d: number) => setDistanceM((m) => Math.max(0, Math.round((m + d) / 100) * 100))

  const save = async () => {
    if (!ok) return
    const data = { date: date + 12 * 3600e3, distanceM, durationS, note: note.trim(), updatedAt: Date.now() }
    if (ctx?.run) await db.runs.update(ctx.run.id, data)
    else await db.runs.add({ ...base(), ...data, planDayId: planDayId ?? null })
    nav.back()
  }
  const remove = async () => {
    if (ctx?.run) await db.runs.update(ctx.run.id, { deletedAt: Date.now(), updatedAt: Date.now() })
    nav.back()
  }

  const today = startOfDay(Date.now())
  return (
    <main className="screen run">
      <header className="topbar">
        <button className="back label" onClick={nav.back}><ChevronLeft size={20} />{t.back}</button>
        {ctx?.run
          ? <button className={`label ${confirm.armed === 'r' ? 'accent' : 'muted'}`} onClick={() => confirm.ask('r', remove)}>{confirm.armed === 'r' ? t.sure : t.deleteRun}</button>
          : <span className="label">{ctx?.day?.name ?? t.freeRun}</span>}
      </header>
      <div className="scroll run-form">
        <div className="date-row">
          <button className={`chip${date === today ? ' on' : ''}`} onClick={() => setDate(today)}>{t.today}</button>
          <button className={`chip${date === today - DAY ? ' on' : ''}`} onClick={() => setDate(today - DAY)}>{t.yesterday}</button>
          <input className="chip date-input" type="date" value={toInput(date)} max={toInput(today)}
            onChange={(e) => e.target.value && setDate(startOfDay(new Date(e.target.value + 'T12:00').getTime()))} />
        </div>

        <div className="run-field">
          <span className="label muted">{t.distance}</span>
          <div className="numfield">
            <button className="step" aria-label="Dystans mniej" onClick={() => stepDist(-100)}><Minus size={28} /></button>
            <label className="num">
              <input inputMode="decimal" value={distDraft ?? fmtKm(distanceM)}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setDistDraft(e.target.value)}
                onBlur={() => {
                  if (distDraft !== null) {
                    const km = Number(distDraft.replace(',', '.').replace(/[^\d.]/g, ''))
                    if (Number.isFinite(km)) setDistanceM(Math.round(km * 1000))
                  }
                  setDistDraft(null)
                }} />
              <span className="num-unit label">{t.km}</span>
            </label>
            <button className="step" aria-label="Dystans więcej" onClick={() => stepDist(100)}><Plus size={28} /></button>
          </div>
        </div>

        <div className="run-field">
          <span className="label muted">{t.time}</span>
          <label className="num time-num">
            <input inputMode="numeric" pattern="[0-9]*" value={fmtDigits(digits)}
              onChange={(e) => setDigits(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 6))} />
            <span className="label muted">{t.timeHint}</span>
          </label>
        </div>

        <div className="pace-row">
          <span className="label muted">{t.pace}</span>
          <span className="pace-val">{fmtPace(distanceM, durationS)}<small>{t.perKm}</small></span>
        </div>

        <label className="field">
          <span className="label muted">{t.note}</span>
          <input className="note-input" placeholder={t.notePh} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
      <div className="bottom"><button className="primary" disabled={!ok} onClick={save}>{t.save}</button></div>
    </main>
  )
}
