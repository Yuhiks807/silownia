import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { base, db, type Muscle } from '../db'
import { MUSCLES, muscleLabel } from '../exercises'
import type { Nav } from '../lib/nav'
import { SYSTEM_OWNER } from '../seed'
import { t } from '../texts'

// Dodaje ćwiczenie na koniec dnia planu z typowymi ustawieniami.
export async function addToDay(dayId: string, exerciseId: string) {
  const last = (await db.planExercises.where('planDayId').equals(dayId).sortBy('order')).at(-1)
  await db.planExercises.add({
    ...base(), planDayId: dayId, exerciseId, order: (last?.order ?? -1) + 1,
    sets: 3, repsMin: 8, repsMax: 12, restSec: 120,
  })
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l')

export default function Picker({ dayId, nav }: { dayId: string; nav: Nav }) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const all = useLiveQuery(() => db.exercises.filter((e) => !e.deletedAt).toArray(), [])

  const list = (all ?? [])
    .filter((e) => !muscle || e.primaryMuscle === muscle)
    .filter((e) => !q || norm(e.name).includes(norm(q)))
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'))

  const pick = async (id: string) => { await addToDay(dayId, id); nav.back() }

  return (
    <main className="screen">
      <header className="topbar">
        <button className="back label" onClick={nav.back}><ChevronLeft size={20} />{t.back}</button>
        <button className="label accent" onClick={() => nav.go({ name: 'newExercise', dayId })}><Plus size={16} /> {t.newExercise}</button>
      </header>
      <label className="search">
        <Search size={20} />
        <input placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <nav className="chips-row">
        <button className={`chip${!muscle ? ' on' : ''}`} onClick={() => setMuscle(null)}>{t.all}</button>
        {MUSCLES.map((m) => (
          <button key={m.key} className={`chip${muscle === m.key ? ' on' : ''}`} onClick={() => setMuscle(m.key)}>{m.label}</button>
        ))}
      </nav>
      <ul className="scroll ex-list">
        {list.map((e) => (
          <li key={e.id}>
            <button onClick={() => pick(e.id)}>
              <span className="ex-list-name">{e.name}</span>
              <span className="label muted">
                {muscleLabel(e.primaryMuscle)}{e.ownerId !== SYSTEM_OWNER && <span className="accent"> · {t.own}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
