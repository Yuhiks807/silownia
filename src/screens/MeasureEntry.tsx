import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import NumberField from '../components/NumberField'
import { base, db, type BodyField } from '../db'
import { fmtKg, parseDec } from '../lib/format'
import type { Nav } from '../lib/nav'
import { latest } from '../lib/stats'
import { useConfirm } from '../lib/useConfirm'
import { t } from '../texts'

const DAY = 864e5
const CIRC: Exclude<BodyField, 'weightKg'>[] = ['waistCm', 'chestCm', 'hipsCm', 'armCm', 'thighCm']
const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
const toInput = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export default function MeasureEntry({ id, nav }: { id?: string; nav: Nav }) {
  const confirm = useConfirm()
  const [date, setDate] = useState(startOfDay(Date.now()))
  const [weight, setWeight] = useState(75)
  const [hasWeight, setHasWeight] = useState(true)
  const [circ, setCirc] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState(false)

  const ctx = useLiveQuery(async () => {
    const all = (await db.measurements.toArray()).filter((m) => !m.deletedAt).sort((a, b) => a.date - b.date)
    return { m: id ? await db.measurements.get(id) : undefined, all }
  }, [id])

  // Wypełnij raz: z edytowanego pomiaru albo masą z ostatniego pomiaru.
  useEffect(() => {
    if (!ctx || loaded) return
    if (ctx.m) {
      setDate(startOfDay(ctx.m.date))
      setHasWeight(ctx.m.weightKg != null)
      if (ctx.m.weightKg != null) setWeight(ctx.m.weightKg)
      setCirc(Object.fromEntries(CIRC.map((f) => [f, ctx.m![f] != null ? fmtKg(ctx.m![f]!) : ''])))
    } else {
      const w = latest(ctx.all, 'weightKg')
      if (w) setWeight(w.value)
    }
    setLoaded(true)
  }, [ctx, loaded])

  const values = Object.fromEntries(CIRC.map((f) => [f, parseDec(circ[f] ?? '')])) as Record<Exclude<BodyField, 'weightKg'>, number | null>
  const ok = hasWeight ? weight > 0 : CIRC.some((f) => values[f] != null)

  const save = async () => {
    if (!ok) return
    const data = { date: date + 12 * 3600e3, weightKg: hasWeight ? weight : null, ...values, updatedAt: Date.now() }
    if (ctx?.m) await db.measurements.update(ctx.m.id, data)
    else await db.measurements.add({ ...base(), ...data })
    nav.back()
  }
  const remove = async () => {
    if (ctx?.m) await db.measurements.update(ctx.m.id, { deletedAt: Date.now(), updatedAt: Date.now() })
    nav.back()
  }

  const today = startOfDay(Date.now())
  const prev = (f: Exclude<BodyField, 'weightKg'>) => ctx && latest(ctx.all.filter((m) => m.id !== id), f)
  return (
    <main className="screen run">
      <header className="topbar">
        <button className="back label" onClick={nav.back}><ChevronLeft size={20} />{t.back}</button>
        {ctx?.m
          ? <button className={`label ${confirm.armed === 'm' ? 'accent' : 'muted'}`} onClick={() => confirm.ask('m', remove)}>{confirm.armed === 'm' ? t.sure : t.deleteMeasurement}</button>
          : <span className="label">{t.newMeasurement}</span>}
      </header>
      <div className="scroll run-form">
        <div className="date-row">
          <button className={`chip${date === today ? ' on' : ''}`} onClick={() => setDate(today)}>{t.today}</button>
          <button className={`chip${date === today - DAY ? ' on' : ''}`} onClick={() => setDate(today - DAY)}>{t.yesterday}</button>
          <input className="chip date-input" type="date" value={toInput(date)} max={toInput(today)}
            onChange={(e) => e.target.value && setDate(startOfDay(new Date(e.target.value + 'T12:00').getTime()))} />
        </div>

        <div className="run-field">
          <div className="field-head">
            <span className="label muted">{t.bodyWeight}</span>
            <button className={`chip${!hasWeight ? ' on' : ''}`} onClick={() => setHasWeight(!hasWeight)}>{t.noWeight}</button>
          </div>
          {hasWeight && <NumberField label={t.kg} value={weight} step={0.1} per={10} format={fmtKg} parse={(s) => parseDec(s) ?? 0} onChange={setWeight} />}
        </div>

        <div className="run-field">
          <span className="label muted">{t.circumferences}</span>
          <div className="circ-grid">
            {CIRC.map((f) => {
              const p = prev(f)
              return (
                <label key={f} className="circ">
                  <span className="label muted">{t.bodyFields[f]}</span>
                  <input inputMode="decimal" enterKeyHint="done" placeholder={p ? fmtKg(p.value) : '–'} value={circ[f] ?? ''}
                    onChange={(e) => setCirc({ ...circ, [f]: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
                </label>
              )
            })}
          </div>
        </div>
      </div>
      <div className="bottom"><button className="primary" disabled={!ok} onClick={save}>{t.save}</button></div>
    </main>
  )
}
