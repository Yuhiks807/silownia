import { ChevronLeft } from 'lucide-react'
import { useState } from 'react'
import { base, db, type Muscle } from '../db'
import { MUSCLES } from '../exercises'
import type { Nav } from '../lib/nav'
import { t } from '../texts'
import { addToDay } from './Picker'

export default function NewExercise({ dayId, nav }: { dayId: string; nav: Nav }) {
  const [name, setName] = useState('')
  const [primary, setPrimary] = useState<Muscle | null>(null)
  const [secondary, setSecondary] = useState<Muscle[]>([])
  const ok = name.trim().length > 1 && primary

  const save = async () => {
    if (!ok) return
    const ex = { ...base(), name: name.trim(), primaryMuscle: primary, secondaryMuscles: secondary.filter((m) => m !== primary), weightStep: 2.5 }
    await db.exercises.add(ex)
    await addToDay(dayId, ex.id)
    nav.back(); nav.back() // wracamy do planu, z pominięciem listy ćwiczeń
  }
  const toggle = (m: Muscle) => setSecondary((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]))

  return (
    <main className="screen">
      <header className="topbar">
        <button className="back label" onClick={nav.back}><ChevronLeft size={20} />{t.back}</button>
        <span className="label">{t.newExercise}</span>
      </header>
      <div className="scroll form">
        <label className="field">
          <span className="label muted">{t.exerciseName}</span>
          <input className="plan-name ex-name-input" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="field">
          <span className="label muted">{t.primaryMuscle}</span>
          <div className="chips-wrap">
            {MUSCLES.map((m) => <button key={m.key} className={`chip${primary === m.key ? ' on' : ''}`} onClick={() => setPrimary(m.key)}>{m.label}</button>)}
          </div>
        </div>
        <div className="field">
          <span className="label muted">{t.secondaryMuscles}</span>
          <div className="chips-wrap">
            {MUSCLES.filter((m) => m.key !== primary).map((m) => (
              <button key={m.key} className={`chip${secondary.includes(m.key) ? ' on' : ''}`} onClick={() => toggle(m.key)}>{m.label}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="bottom"><button className="primary" disabled={!ok} onClick={save}>{t.save}</button></div>
    </main>
  )
}
