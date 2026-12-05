import { Minus, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'

interface Props {
  label: string
  value: number
  step: number
  format: (n: number) => string
  parse: (s: string) => number
  onChange: (n: number) => void
  big?: boolean
  per?: number // dokładność: 4 = co 0,25; 10 = co 0,1
}

// Duża liczba z przyciskami −/+. Tapnięcie w liczbę otwiera klawiaturę.
export default function NumberField({ label, value, step, format, parse, onChange, big, per = 4 }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  useEffect(() => setDraft(null), [value])
  const change = (d: number) => onChange(Math.max(0, Math.round((value + d) * per) / per))

  return (
    <div className={`numfield${big ? ' big' : ''}`}>
      <button className="step" aria-label={`${label} mniej`} onClick={() => change(-step)}>
        <Minus size={32} strokeWidth={2} />
      </button>
      <label className="num">
        <input
          inputMode="decimal"
          enterKeyHint="done"
          value={draft ?? format(value)}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => { if (draft !== null) onChange(parse(draft)); setDraft(null) }}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
        />
        <span className="num-unit label">{label}</span>
      </label>
      <button className="step" aria-label={`${label} więcej`} onClick={() => change(step)}>
        <Plus size={32} strokeWidth={2} />
      </button>
    </div>
  )
}
