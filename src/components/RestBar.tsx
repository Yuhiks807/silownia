import { fmtClock } from '../lib/format'
import { t } from '../texts'

interface Props { remaining: number; total: number; onAdd: () => void; onSkip: () => void }

export default function RestBar({ remaining, total, onAdd, onSkip }: Props) {
  const over = remaining <= 0
  const progress = total > 0 ? Math.min(1, Math.max(0, 1 - remaining / total)) : 1
  return (
    <div className={`rest${over ? ' over' : ''}`} role="timer">
      <div className="rest-fill" style={{ transform: `scaleX(${progress})` }} />
      <div className="rest-body">
        <span className="label">{over ? t.restOver : t.rest}</span>
        <span className="rest-time">{over ? `+${fmtClock(-remaining)}` : fmtClock(remaining)}</span>
      </div>
      {!over && <button className="rest-btn" onClick={onAdd}>{t.add30}</button>}
      <button className="rest-btn" onClick={onSkip}>{over ? 'OK' : t.skip}</button>
    </div>
  )
}
