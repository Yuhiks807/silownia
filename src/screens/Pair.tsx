import { useLiveQuery } from 'dexie-react-hooks'
import { Footprints, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import TabBar from '../components/TabBar'
import { db } from '../db'
import { fmtKm, fmtPace } from '../lib/format'
import type { Nav } from '../lib/nav'
import { average, compare, fmtPct, loadMine, loadPartner } from '../lib/stats'
import { getPair, getProfile, joinLater, restore, setup, syncNow, usePairVersion, useSync, type SetupResult } from '../sync'
import { t } from '../texts'

const errText = (r: SetupResult, recovery = false) =>
  r.ok ? '' : r.reason === 'offline' ? t.needOnline : r.reason === 'bad-code' ? (recovery ? t.badRecovery : t.badCode) : `${t.somethingWrong}: ${r.message ?? ''}`

function Setup({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState('')
  const [mode, setMode] = useState<'main' | 'join' | 'restore'>('main')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const run = async (fn: () => Promise<SetupResult>, isRecovery = false) => {
    setBusy(true); setErr('')
    const r = await fn()
    setBusy(false)
    if (r.ok) onDone(); else setErr(errText(r, isRecovery))
  }
  const okName = name.trim().length > 0

  return (
    <div className="scroll form">
      <p className="intro">{t.pairIntro}</p>
      {mode !== 'restore' && (
        <label className="field">
          <span className="label muted">{t.yourName}</span>
          <input className="plan-name ex-name-input" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      )}
      {mode === 'main' && (
        <div className="field">
          <button className="primary" disabled={!okName || busy} onClick={() => run(() => setup(name.trim(), 'create'))}>{busy ? t.working : t.createPair}</button>
          <button className="secondary" disabled={busy} onClick={() => setMode('join')}>{t.joinPair}</button>
          <button className="link label muted" onClick={() => setMode('restore')}>{t.haveRecovery}</button>
        </div>
      )}
      {mode === 'join' && (
        <div className="field">
          <input className="code-input" placeholder={t.pairCodePh} maxLength={6} autoCapitalize="characters" value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
          <button className="primary" disabled={!okName || code.length !== 6 || busy} onClick={() => run(() => setup(name.trim(), 'join', code))}>{busy ? t.working : t.joinPair}</button>
          <button className="link label muted" onClick={() => setMode('main')}>{t.back}</button>
        </div>
      )}
      {mode === 'restore' && (
        <div className="field">
          <input className="code-input" placeholder={t.recoveryPh} maxLength={14} autoCapitalize="characters" value={recovery}
            onChange={(e) => setRecovery(e.target.value.toUpperCase())} />
          <button className="primary" disabled={recovery.replace(/\W/g, '').length < 12 || busy} onClick={() => run(() => restore(recovery), true)}>{busy ? t.working : t.restore}</button>
          <button className="link label muted" onClick={() => setMode('main')}>{t.back}</button>
        </div>
      )}
      {err && <p className="err label">{err}</p>}
    </div>
  )
}

function PartnerRecent({ partnerId }: { partnerId: string }) {
  const items = useLiveQuery(async () => {
    const rows = await db.partner.where('ownerId').equals(partnerId).toArray()
    const live = rows.filter((r) => !r.deletedAt)
    const days = new Map(live.filter((r) => r.tbl === 'planDays').map((r) => [r.id, r.data.name as string]))
    const sets = live.filter((r) => r.tbl === 'workoutSets')
    const ws = live.filter((r) => r.tbl === 'workouts' && r.data.finishedAt).map((r) => ({
      at: r.data.startedAt as number, kind: 'gym' as const, id: r.id,
      name: days.get(r.data.planDayId as string) ?? t.freeWorkout,
      detail: `${sets.filter((s) => s.data.workoutId === r.id).length} ${t.sets.toLowerCase()}`,
    }))
    const runs = live.filter((r) => r.tbl === 'runs').map((r) => ({
      at: r.data.date as number, kind: 'run' as const, id: r.id,
      name: `${t.run} ${fmtKm(r.data.distanceM as number)} km`,
      detail: `${fmtPace(r.data.distanceM as number, r.data.durationS as number)} /km`,
    }))
    return [...ws, ...runs].sort((a, b) => b.at - a.at).slice(0, 6)
  }, [partnerId])
  return (
    <section className="pair-sec">
      <h2 className="label muted">{t.partnerRecent}</h2>
      {items?.length === 0 && <p className="label muted">{t.nothingYet}</p>}
      <ul>
        {items?.map((i) => (
          <li key={i.id} className="pair-item">
            <span className="label muted">{new Date(i.at).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })}</span>
            <span className="pair-item-name">{i.name}</span>
            <span className="label muted">{i.detail}</span>
            {i.kind === 'run' && <Footprints size={16} className="muted" />}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Compare({ partnerId, partnerName }: { partnerId: string; partnerName: string }) {
  const rows = useLiveQuery(async () => compare(await loadMine(), await loadPartner(partnerId)), [partnerId])
  if (!rows) return null
  const me = average(rows.map((r) => r.me))
  const them = average(rows.map((r) => r.partner))
  return (
    <section className="pair-sec">
      <h2 className="label muted">{t.compareTitle}</h2>
      {rows.length === 0 ? <p className="label muted hint">{t.compareEmpty}</p> : (
        <>
          <div className="cmp-sum">
            <div><span className="label muted">{t.you}</span><span className="stat">{fmtPct(me)}</span></div>
            <div><span className="label muted">{partnerName}</span><span className="stat">{fmtPct(them)}</span></div>
          </div>
          <ul className="cmp-list">
            <li className="cmp-row cmp-cols"><span /><span className="label muted">{t.you}</span><span className="label muted">{partnerName}</span></li>
            {rows.map((r) => (
              <li key={r.ex.id} className="cmp-row">
                <span className="cmp-name">{r.ex.name}</span>
                <span className="cmp-n">{fmtPct(r.me)}</span>
                <span className="cmp-n">{fmtPct(r.partner)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="hint label muted">{t.compareHint}</p>
    </section>
  )
}

export default function Pair({ nav }: { nav: Nav }) {
  const [, force] = useState(0)
  usePairVersion()
  const sync = useSync()
  const profile = getProfile()
  const pair = getPair()
  const [joinCode, setJoinCode] = useState('')
  const [showRec, setShowRec] = useState(false)
  const [err, setErr] = useState('')

  const status = sync.status === 'syncing' ? t.syncing
    : sync.status === 'offline' ? t.offline
    : sync.status === 'error' ? t.syncError
    : sync.lastSync ? t.syncedAt(new Date(sync.lastSync).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })) : ''

  return (
    <main className="screen">
      <header className="topbar"><span className="label">{t.tabPair}</span></header>
      {!profile ? <Setup onDone={() => force((x) => x + 1)} /> : (
        <div className="scroll">
          <div className="pair-people">
            <div><span className="label muted">{t.you}</span><span className="pair-name">{profile.name}</span></div>
            <div>
              <span className="label muted">{t.partner}</span>
              <span className={`pair-name${pair.partner ? '' : ' muted'}`}>{pair.partner?.name ?? '—'}</span>
            </div>
          </div>

          {!pair.partner && pair.code && (
            <section className="pair-sec">
              <span className="label muted">{t.waitingPartner}</span>
              <span className="pair-code">{pair.code}</span>
              <p className="hint label muted">{t.giveCode}</p>
            </section>
          )}
          {!pair.partner && !pair.code && (
            <section className="pair-sec">
              <input className="code-input" placeholder={t.pairCodePh} maxLength={6} value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
              <button className="secondary" disabled={joinCode.length !== 6} onClick={async () => {
                const r = await joinLater(joinCode); setErr(errText(r))
              }}>{t.joinPair}</button>
              {err && <p className="err label">{err}</p>}
            </section>
          )}

          {pair.partner && <PartnerRecent partnerId={pair.partner.id} />}
          {pair.partner && <Compare partnerId={pair.partner.id} partnerName={pair.partner.name} />}

          <section className="pair-sec">
            <h2 className="label muted">{t.syncStatus}</h2>
            <p className={`sync-line${sync.status === 'error' ? ' accent' : ''}`}>{status}</p>
            {sync.pending > 0 && <p className="label muted">{t.pendingChanges(sync.pending)}</p>}
            {sync.status === 'error' && sync.error && <p className="label muted hint">{sync.error}</p>}
            <button className="chip with-icon" onClick={() => void syncNow()} disabled={sync.status === 'syncing'}>
              <RefreshCw size={16} />{t.syncNow}
            </button>
          </section>

          <section className="pair-sec">
            <h2 className="label muted">{t.recoveryCode}</h2>
            {showRec
              ? <span className="pair-code small">{profile.recovery}</span>
              : <button className="chip" onClick={() => setShowRec(true)}>{t.showRecovery}</button>}
            <p className="hint label muted">{t.recoveryHint}</p>
          </section>
        </div>
      )}
      <TabBar current="pair" nav={nav} />
    </main>
  )
}
