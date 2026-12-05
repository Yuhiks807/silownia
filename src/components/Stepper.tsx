import { Minus, Plus } from 'lucide-react'

interface Props {
  label: string
  value: number
  display?: string
  onChange: (n: number) => void
  step?: number
  min?: number
  max?: number
}

// Mała liczba z −/+ do ustawień planu.
export default function Stepper({ label, value, display, onChange, step = 1, min = 0, max = 999 }: Props) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)))
  return (
    <div className="stepper">
      <span className="label muted">{label}</span>
      <div className="stepper-row">
        <button aria-label={`${label} mniej`} onClick={() => set(value - step)}><Minus size={22} /></button>
        <span className="stepper-val">{display ?? value}</span>
        <button aria-label={`${label} więcej`} onClick={() => set(value + step)}><Plus size={22} /></button>
      </div>
    </div>
  )
}
