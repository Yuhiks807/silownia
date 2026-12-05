import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { SUPABASE_KEY, SUPABASE_URL } from './config'
import { db, type PartnerRow } from './db'

// Tabele z telefonu, które trafiają do Supabase.
export const SYNC_TABLES = ['exercises', 'plans', 'planDays', 'planExercises', 'workouts', 'workoutSets', 'planRuns', 'runs', 'measurements', 'goals'] as const

const K = {
  profile: 'silownia.profile', // { id, name, recovery }
  pair: 'silownia.pair', // { code, partner: { id, name } | null }
  lastPush: 'silownia.lastPush',
  lastPull: 'silownia.lastPull',
}

export interface Profile { id: string; name: string; recovery: string }
export interface PairInfo { code: string | null; partner: { id: string; name: string } | null }
export interface SyncState {
  status: 'off' | 'idle' | 'syncing' | 'offline' | 'error'
  lastSync: number | null
  pending: number
  error: string | null
}

const readJson = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
export const getProfile = () => readJson<Profile>(K.profile)
export const getPair = () => readJson<PairInfo>(K.pair) ?? { code: null, partner: null }

let client: SupabaseClient | null = null
const sb = () => (client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'silownia.auth' },
}))

// --- stan dla interfejsu ---
let state: SyncState = { status: getProfile() ? 'idle' : 'off', lastSync: Number(localStorage.getItem('silownia.lastSync')) || null, pending: 0, error: null }
const listeners = new Set<() => void>()
const set = (p: Partial<SyncState>) => { state = { ...state, ...p }; listeners.forEach((l) => l()) }
export const useSync = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
let pairVersion = 0
const pairListeners = new Set<() => void>()
const bumpPair = () => { pairVersion++; pairListeners.forEach((l) => l()) }
export const usePairVersion = () => useSyncExternalStore((l) => { pairListeners.add(l); return () => pairListeners.delete(l) }, () => pairVersion)

// --- automatyczny czas zmiany i zaplanowanie wysyłki ---
let timer: ReturnType<typeof setTimeout> | undefined
const schedule = (ms = 3000) => { clearTimeout(timer); timer = setTimeout(() => void syncNow(), ms) }

for (const name of SYNC_TABLES) {
  const table = db.table(name)
  table.hook('creating', (_pk, obj) => { if (!obj.updatedAt) obj.updatedAt = Date.now(); if (getProfile()) schedule() })
  table.hook('updating', (mods) => {
    if (getProfile()) schedule()
    return 'updatedAt' in (mods as object) ? undefined : { updatedAt: Date.now() }
  })
}

async function countPending() {
  const since = Number(localStorage.getItem(K.lastPush)) || 0
  let n = 0
  for (const name of SYNC_TABLES) n += await db.table(name).filter((r) => r.updatedAt > since).count()
  return n
}

async function uid() {
  const { data } = await sb().auth.getSession()
  return data.session?.user.id ?? null
}

async function push(me: string) {
  const since = Number(localStorage.getItem(K.lastPush)) || 0
  let maxTs = since
  for (const name of SYNC_TABLES) {
    const rows = await db.table(name).filter((r) => r.updatedAt > since).toArray()
    for (let i = 0; i < rows.length; i += 400) {
      const chunk = rows.slice(i, i + 400)
      const { error } = await sb().from('records').upsert(chunk.map((r) => ({
        owner_id: me, tbl: name, id: r.id, data: r, updated_at: r.updatedAt, deleted_at: r.deletedAt ?? null,
      })), { onConflict: 'owner_id,tbl,id' })
      if (error) throw error
      for (const r of chunk) maxTs = Math.max(maxTs, r.updatedAt)
    }
  }
  localStorage.setItem(K.lastPush, String(maxTs))
}

interface Rec { owner_id: string; tbl: string; id: string; data: Record<string, unknown>; updated_at: number; deleted_at: number | null; synced_at: string }

async function pullPartner(me: string) {
  let since = localStorage.getItem(K.lastPull) ?? '1970-01-01T00:00:00Z'
  for (;;) {
    const { data, error } = await sb().from('records').select('*').neq('owner_id', me).gt('synced_at', since).order('synced_at').limit(1000)
    if (error) throw error
    const rows = (data ?? []) as Rec[]
    if (!rows.length) break
    await db.partner.bulkPut(rows.map((r): PartnerRow => ({
      key: `${r.tbl}:${r.id}`, tbl: r.tbl, id: r.id, ownerId: r.owner_id, data: r.data, updatedAt: r.updated_at, deletedAt: r.deleted_at,
    })))
    since = rows.at(-1)!.synced_at
    localStorage.setItem(K.lastPull, since)
    if (rows.length < 1000) break
  }
}

// Pobiera własne dane z serwera (np. po przywróceniu konta na nowym telefonie).
async function pullOwn(me: string) {
  let from = 0
  for (;;) {
    const { data, error } = await sb().from('records').select('*').eq('owner_id', me).order('synced_at').range(from, from + 999)
    if (error) throw error
    const rows = (data ?? []) as Rec[]
    for (const name of SYNC_TABLES) {
      const mine = rows.filter((r) => r.tbl === name).map((r) => r.data)
      if (!mine.length) continue
      const local = new Map((await db.table(name).bulkGet(mine.map((m) => m.id as string))).filter(Boolean).map((x) => [x.id, x]))
      await db.table(name).bulkPut(mine.filter((m) => !local.get(m.id) || (local.get(m.id).updatedAt ?? 0) < (m.updatedAt as number)))
    }
    if (rows.length < 1000) break
    from += 1000
  }
}

async function refreshPair(me: string) {
  const { data: profiles, error } = await sb().from('profiles').select('id, name, pair_id')
  if (error) throw error
  const mine = profiles?.find((p) => p.id === me)
  const partner = profiles?.find((p) => p.id !== me) ?? null
  let code: string | null = null
  if (mine?.pair_id) {
    const { data } = await sb().from('pairs').select('code').eq('id', mine.pair_id).maybeSingle()
    code = data?.code ?? null
  }
  const prev = getPair()
  const next: PairInfo = { code, partner: partner ? { id: partner.id, name: partner.name } : null }
  localStorage.setItem(K.pair, JSON.stringify(next))
  if (JSON.stringify(prev) !== JSON.stringify(next)) bumpPair()
}

let running: Promise<void> | null = null
export function syncNow(): Promise<void> {
  if (!getProfile()) return Promise.resolve()
  if (running) return running
  running = (async () => {
    if (!navigator.onLine) { set({ status: 'offline', pending: await countPending() }); return }
    set({ status: 'syncing', error: null })
    try {
      const me = await uid()
      if (!me) throw new Error('Brak sesji')
      await push(me)
      await refreshPair(me)
      await pullPartner(me)
      const now = Date.now()
      localStorage.setItem('silownia.lastSync', String(now))
      set({ status: 'idle', lastSync: now, pending: await countPending() })
    } catch (e) {
      set({ status: navigator.onLine ? 'error' : 'offline', error: e instanceof Error ? e.message : String(e), pending: await countPending() })
    }
  })().finally(() => { running = null })
  return running
}

export function startSync() {
  if (!getProfile()) return
  void syncNow()
  window.addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void syncNow() })
  setInterval(() => { if (document.visibilityState === 'visible') void syncNow() }, 60_000)
}

// --- zakładanie konta, pary i odzyskiwanie ---
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newRecoveryCode = () => {
  const b = crypto.getRandomValues(new Uint8Array(12))
  const s = [...b].map((x) => ALPHABET[x % ALPHABET.length]).join('')
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`
}

async function signIn() {
  const existing = await uid()
  if (existing) return existing
  const { data, error } = await sb().auth.signInAnonymously()
  if (error) throw error
  return data.user!.id
}

export type SetupResult = { ok: true } | { ok: false; reason: 'offline' | 'bad-code' | 'error'; message?: string }

export async function setup(name: string, mode: 'create' | 'join', code?: string): Promise<SetupResult> {
  if (!navigator.onLine) return { ok: false, reason: 'offline' }
  try {
    const me = await signIn()
    const { error: pe } = await sb().from('profiles').upsert({ id: me, name }, { onConflict: 'id' })
    if (pe) throw pe
    const recovery = newRecoveryCode()
    const { error: re } = await sb().rpc('set_recovery', { code: recovery })
    if (re) throw re
    if (mode === 'create') {
      const { error } = await sb().rpc('create_pair')
      if (error) throw error
    } else {
      const { data, error } = await sb().rpc('join_pair', { pair_code: code ?? '' })
      if (error) throw error
      if (!data) return { ok: false, reason: 'bad-code' }
    }
    localStorage.setItem(K.profile, JSON.stringify({ id: me, name, recovery } satisfies Profile))
    localStorage.removeItem(K.lastPush)
    set({ status: 'idle' })
    await syncNow()
    startSync()
    return { ok: true }
  } catch (e) {
    return { ok: false, reason: 'error', message: e instanceof Error ? e.message : String(e) }
  }
}

// Dołączenie do pary później (gdy profil już istnieje).
export async function joinLater(code: string): Promise<SetupResult> {
  if (!navigator.onLine) return { ok: false, reason: 'offline' }
  const { data, error } = await sb().rpc('join_pair', { pair_code: code })
  if (error) return { ok: false, reason: 'error', message: error.message }
  if (!data) return { ok: false, reason: 'bad-code' }
  localStorage.removeItem(K.lastPull)
  await syncNow()
  return { ok: true }
}

export async function restore(recovery: string): Promise<SetupResult> {
  if (!navigator.onLine) return { ok: false, reason: 'offline' }
  try {
    const me = await signIn()
    const { data, error } = await sb().rpc('restore_account', { code: recovery })
    if (error) throw error
    if (!data) return { ok: false, reason: 'bad-code' }
    const { data: prof } = await sb().from('profiles').select('name').eq('id', me).maybeSingle()
    localStorage.setItem(K.profile, JSON.stringify({ id: me, name: prof?.name ?? '', recovery: recovery.toUpperCase().trim() } satisfies Profile))
    await pullOwn(me)
    localStorage.setItem(K.lastPush, String(Date.now()))
    localStorage.removeItem(K.lastPull)
    set({ status: 'idle' })
    await syncNow()
    startSync()
    return { ok: true }
  } catch (e) {
    return { ok: false, reason: 'error', message: e instanceof Error ? e.message : String(e) }
  }
}
