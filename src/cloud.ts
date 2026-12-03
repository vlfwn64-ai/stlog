// 로그인(구글·카카오)과 클라우드 동기화 (Supabase)
// - 기록 전체를 사용자별 한 줄(user_data.data)로 저장
// - 처음 로그인할 때 이 기기·클라우드 둘 다 기록이 있으면 어느 쪽을 쓸지 묻는다
// - 그 뒤로는 바뀔 때마다 올리고, 앱을 열거나 돌아올 때 더 새 쪽을 받는다
import { useSyncExternalStore } from 'react'
import { createClient } from '@supabase/supabase-js'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { PREVIEW, SUPABASE_ANON_KEY, SUPABASE_URL } from './config'
import type { AppState } from './store'
import { getState, onChange, prepare, resetAll, setState } from './store'

export const cloudReady = !!(SUPABASE_URL && SUPABASE_ANON_KEY)

const sb: SupabaseClient | null = cloudReady
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } })
  : null

/** 친구 기능(friends.ts)에서 같은 클라이언트를 쓴다 */
export const supa = () => sb
export const sessionUser = () => cs.session?.user.id ?? null

export type Provider = 'google' | 'kakao'

export interface CloudState {
  session: Session | null
  status: 'off' | 'idle' | 'syncing' | 'error'
  lastSync?: number
  /** 앱 시작 때 저장된 로그인 확인을 마쳤는지 */
  checked: boolean
  /** 로그인한 사용자의 기록을 이 기기에 맞춰 뒀는지 (처음 로그인이면 첫 동기화 뒤) */
  ready: boolean
  /** 처음 로그인했는데 양쪽 다 기록이 있을 때 */
  choice?: { remote: AppState; remoteAt: number }
  /** 관리자가 준 미라클 티어 */
  miracle?: boolean
  /** 로그인 없이 게스트로 쓰는 중 (기록은 이 기기에만) */
  guest: boolean
}

const GUEST_KEY = 'stlog:guest'
const readGuest = () => {
  try {
    return localStorage.getItem(GUEST_KEY) === '1'
  } catch {
    return false
  }
}
const setGuestFlag = (on: boolean) => {
  try {
    if (on) localStorage.setItem(GUEST_KEY, '1')
    else localStorage.removeItem(GUEST_KEY)
  } catch {
    /* 무시 */
  }
}

/** 로그인 없이 시작: 기록은 이 기기에만 남고, 나중에 로그인하면 그대로 계정에 올라간다 */
export function startGuest() {
  setGuestFlag(true)
  emit({ guest: true })
}

/** 게스트 끝내기: 이 기기 기록을 지우고 로그인 화면으로 */
export function endGuest() {
  setGuestFlag(false)
  emit({ guest: false })
  resetAll()
}

const MIRACLE_KEY = 'stlog:miracle'
const readMiracle = () => {
  try {
    return localStorage.getItem(MIRACLE_KEY) === '1'
  } catch {
    return false
  }
}
let cs: CloudState = { session: null, status: cloudReady ? 'idle' : 'off', checked: !cloudReady, ready: false, miracle: cloudReady && readMiracle(), guest: cloudReady && readGuest() }
const subs = new Set<() => void>()
const emit = (p: Partial<CloudState>) => {
  cs = { ...cs, ...p }
  subs.forEach((f) => f())
}
export const useCloud = () =>
  useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => cs,
  )

/** 이 기기가 어느 사용자와 연결됐는지 (처음 동기화를 마친 뒤) */
const LINK = 'stlog:linked'
const linkedTo = () => {
  try {
    return localStorage.getItem(LINK)
  } catch {
    return null
  }
}
const setLinked = (id: string | null) => {
  try {
    if (id) localStorage.setItem(LINK, id)
    else localStorage.removeItem(LINK)
  } catch {
    /* 무시 */
  }
}

/** 이 기기가 마지막으로 맞춘 클라우드 기록 시각(ms). 올릴 때 클라우드가 그대로일 때만 덮어쓴다 */
const BASE = 'stlog:base'
const baseAt = (): number | null => {
  try {
    const v = localStorage.getItem(BASE)
    return v ? Number(v) : null
  } catch {
    return null
  }
}
const setBase = (at: number | null) => {
  try {
    if (at === null) localStorage.removeItem(BASE)
    else localStorage.setItem(BASE, String(at))
  } catch {
    /* 무시 */
  }
}
const iso = (ms: number) => new Date(ms).toISOString()

/** 기록이 사실상 비어 있는지 (새 기기·막 온보딩만 한 상태) */
export const isEmpty = (s: AppState) => !s.onboarded || (s.sessions.length === 0 && s.tests.length === 0 && !s.active && !(s.etcLogs ?? []).length && !s.etcActive)

const isProvider = (p: unknown): p is Provider => p === 'google' || p === 'kakao'

/**
 * 이번에 로그인한 방법.
 * 카카오·구글 이메일이 같으면 서버가 한 계정으로 합쳐서 app_metadata.provider는 처음 가입한 쪽으로 남고,
 * 연결별 마지막 로그인 시각도 믿을 수 없어서, 이 기기에서 누른 버튼을 먼저 본다.
 */
export const providerOf = (s: Session | null): Provider | null => {
  if (!s) return null
  let picked: string | null = null
  try {
    picked = localStorage.getItem(PICKED)
  } catch {
    /* 무시 */
  }
  if (isProvider(picked) && linkedProviders(s).includes(picked)) return picked
  const ids = (s?.user?.identities ?? []).filter((i) => isProvider(i.provider))
  const latest = [...ids].sort((a, b) => (b.last_sign_in_at ?? '').localeCompare(a.last_sign_in_at ?? ''))[0]
  if (latest) return latest.provider as Provider
  const p = s?.user?.app_metadata?.provider
  return isProvider(p) ? p : null
}

/** 이 계정에 연결된 로그인 방법 전부 */
export const linkedProviders = (s: Session | null): Provider[] => {
  const list = (s?.user?.app_metadata?.providers as string[] | undefined) ?? (s?.user?.identities ?? []).map((i) => i.provider)
  return [...new Set(list)].filter(isProvider)
}

/** 사용자가 누른 로그인 버튼 (서버 기록보다 정확해서 이걸로 표시) */
const PICKED = 'stlog:provider'

/** 미라클 티어인지 (오프라인 대비로 이 기기에도 기억) */
export const cloudMiracle = () => !!cs.miracle
async function loadMiracle(userId: string) {
  if (!sb) return
  const { data, error } = await sb.from('miracle').select('user_id').eq('user_id', userId).maybeSingle()
  if (error) return
  const on = !!data
  try {
    localStorage.setItem(MIRACLE_KEY, on ? '1' : '0')
  } catch {
    /* 저장 못 해도 이번 실행에는 쓴다 */
  }
  emit({ miracle: on })
}

/** 관리자만: 미라클 주기·빼기 */
export async function adminSetMiracle(userId: string, on: boolean) {
  if (!sb) throw new Error('cloud off')
  const { error } = await sb.rpc('admin_set_miracle', { target: userId, on_: on })
  if (error) throw error
  if (cs.session?.user.id === userId) void loadMiracle(userId)
}

/* ───────── 알림 (개발자 공지, supabase/notices.sql) ───────── */

export interface Notice {
  id: string
  kind: 'update' | 'notice'
  title: string
  body: string
  created_at: string
}
const NOTICE_KEY = 'stlog:notices'
let notices: Notice[] = (() => {
  try {
    return JSON.parse(localStorage.getItem(NOTICE_KEY) ?? '[]') as Notice[]
  } catch {
    return []
  }
})()
const noticeListeners = new Set<() => void>()
const setNotices = (n: Notice[]) => {
  notices = n
  try {
    localStorage.setItem(NOTICE_KEY, JSON.stringify(n))
  } catch {
    /* 무시 */
  }
  noticeListeners.forEach((l) => l())
}
/** 알림 목록 (새 글이 위). 이 기기에 기억해 두고 서버에서 새로 받는다 */
export const useNotices = () =>
  useSyncExternalStore(
    (cb) => {
      noticeListeners.add(cb)
      return () => noticeListeners.delete(cb)
    },
    () => notices,
  )
let lastFetch = 0
export async function loadNotices(force = false) {
  if (!sb || (!force && Date.now() - lastFetch < 60000)) return
  lastFetch = Date.now()
  const { data, error } = await sb.from('notices').select('id, kind, title, body, created_at').order('created_at', { ascending: false }).limit(50)
  if (!error && data) setNotices(data as Notice[])
}

/** 관리자만: 공지 보내기 · 지우기 (서버가 관리자인지 확인) */
export async function adminPostNotice(kind: Notice['kind'], title: string, body: string) {
  if (!sb) throw new Error('cloud off')
  const { error } = await sb.from('notices').insert({ kind, title, body })
  if (error) throw error
  await loadNotices(true)
}
export async function adminDeleteNotice(id: string) {
  if (!sb) throw new Error('cloud off')
  const { error } = await sb.from('notices').delete().eq('id', id)
  if (error) throw error
  await loadNotices(true)
}

/** 관리자 계정인지 (서버 함수 is_admin, supabase/admin.sql) */
export async function isAdmin(): Promise<boolean> {
  if (!sb || !cs.session) return false
  const { data, error } = await sb.rpc('is_admin')
  return !error && data === true
}

export interface AdminRow {
  user_id: string
  email: string | null
  provider: string | null
  created_at: string
  updated_at: string | null
  data: AppState | null
  miracle: boolean
}

/** 관리자만: 사용자 전체와 기록. 관리자가 아니면 서버가 거절한다 */
export async function adminUsers(): Promise<AdminRow[]> {
  if (!sb) throw new Error('cloud off')
  const { data, error } = await sb.rpc('admin_users')
  if (error) throw error
  if (cs.session) void loadMiracle(cs.session.user.id)
  return (data ?? []) as AdminRow[]
}

export async function signIn(provider: Provider) {
  if (!sb) return
  try {
    localStorage.setItem(PICKED, provider)
  } catch {
    /* 무시 */
  }
  await sb.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: window.location.origin + import.meta.env.BASE_URL,
      // 카카오는 이메일 없이 (비즈 앱 전환 없이도 되게)
      scopes: provider === 'kakao' ? 'profile_nickname profile_image' : undefined,
      // 저장된 로그인으로 바로 넘어가지 않게: 카카오는 다시 로그인, 구글은 계정 고르기
      // (같은 기기에서 다른 계정으로 로그인할 수 있게)
      queryParams: { prompt: provider === 'kakao' ? 'login' : 'select_account' },
    },
  })
}

/** 로그아웃: 마지막으로 올리고, 이 기기 기록은 비운다 (다음 사람이 볼 수 없게) */
export async function signOut() {
  if (!sb) return
  const linked = !!cs.session && linkedTo() === cs.session.user.id
  if (linked) await push()
  // 못 올렸으면 이 기기 기록은 남겨 둔다 (다음 로그인 때 어느 쪽을 쓸지 묻는다)
  const saved = !linked || (cs.status !== 'error' && !cs.choice)
  clearTimeout(timer)
  try {
    localStorage.removeItem(PICKED)
  } catch {
    /* 무시 */
  }
  // 이 기기만 로그아웃. 서버에 못 닿아도 저장된 로그인은 확실히 지운다
  // (안 지우면 다음에 앱을 열 때 예전 로그인으로 다시 들어가짐)
  try {
    await sb.auth.signOut({ scope: 'local' })
  } catch {
    /* 무시 */
  }
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('sb-') && k.includes('-auth-token'))
      .forEach((k) => localStorage.removeItem(k))
  } catch {
    /* 무시 */
  }
  handled = null
  setLinked(null)
  setBase(null)
  emit({ session: null, choice: undefined, lastSync: undefined, status: 'idle', ready: false })
  if (saved) resetAll()
}

async function fetchRemote(): Promise<{ data: AppState; at: number } | null | 'error'> {
  if (!sb || !cs.session) return 'error'
  const { data, error } = await sb.from('user_data').select('data, updated_at').eq('user_id', cs.session.user.id).maybeSingle()
  if (error) return 'error'
  if (!data) return null
  return { data: data.data as AppState, at: new Date(data.updated_at as string).getTime() }
}

/**
 * 지금 기기 기록을 클라우드에 올린다.
 * 이 기기가 마지막으로 본 뒤 다른 기기가 클라우드를 바꿨으면 덮어쓰지 않고 어느 쪽을 쓸지 묻는다.
 */
async function pushNow(): Promise<void> {
  if (!sb || !cs.session || cs.choice) return
  // 미리보기는 클라우드에 올리지 않는다 (원래 앱 기록 보호)
  if (PREVIEW) return emit({ status: 'idle' })
  emit({ status: 'syncing' })
  const s = getState()
  const at = s.updatedAt ?? Date.now()
  const row = { user_id: cs.session.user.id, data: s, updated_at: iso(at) }
  const base = baseAt()
  // 클라우드에 줄이 없을 때만 새로 넣고, 있으면 마지막으로 본 그대로일 때만 바꾼다
  const { data, error } =
    base === null
      ? await sb.from('user_data').insert(row).select('user_id')
      : await sb.from('user_data').update(row).eq('user_id', row.user_id).eq('updated_at', iso(base)).select('user_id')
  // 이미 줄이 있음 (예전 버전에서 넘어온 기기): pull이 맞춰 준다
  if (error?.code === '23505') return pullNow()
  if (error) return emit({ status: 'error' })
  if (!data?.length) return conflict()
  setBase(at)
  emit({ status: 'idle', lastSync: Date.now() })
}

/** 이 기기와 클라우드가 따로 바뀌었을 때: 사용자에게 묻는다 */
async function conflict() {
  const r = await fetchRemote()
  if (r === 'error') return emit({ status: 'error' })
  if (!r) {
    setBase(null)
    return pushNow()
  }
  emit({ status: 'idle', choice: { remote: r.data, remoteAt: r.at } })
}

function applyRemote(remote: AppState, at: number) {
  // 예전 기록이면 OHP 상태를 채우고, 추정 1RM을 지금 공식으로 맞춰서 받는다
  setState(() => prepare({ ...remote, updatedAt: at }), { fromCloud: true })
  setBase(at)
}

/** 로그인 직후: 어느 기록을 쓸지 정한다 */
async function firstSync() {
  emit({ status: 'syncing' })
  const r = await fetchRemote()
  if (r === 'error') return emit({ status: 'error' })
  const uid = cs.session!.user.id
  const local = getState()
  if (!r || isEmpty(r.data)) {
    // 클라우드가 비었으면 이 기기 기록을 올린다
    setBase(r ? r.at : null)
    setLinked(uid)
    emit({ ready: true })
    return push()
  }
  if (isEmpty(local)) {
    applyRemote(r.data, r.at)
    setLinked(uid)
    return emit({ status: 'idle', lastSync: Date.now(), ready: true })
  }
  // 둘 다 기록이 있으면 사용자에게 묻는다
  emit({ status: 'idle', choice: { remote: r.data, remoteAt: r.at } })
}

/** 처음 로그인 때 고른 쪽으로 맞춘다 */
export async function choose(which: 'local' | 'remote') {
  const c = cs.choice
  if (!c || !cs.session) return
  emit({ choice: undefined, ready: true })
  setLinked(cs.session.user.id)
  // 고른 쪽이 이제 기준: 이 기기를 고르면 지금 클라우드 기록 위에 덮어쓴다
  setBase(c.remoteAt)
  if (which === 'remote') {
    applyRemote(c.remote, c.remoteAt)
    emit({ lastSync: Date.now() })
  } else await push()
}

/** 앱을 열거나 돌아왔을 때: 클라우드와 맞춘다 */
async function pullNow(): Promise<void> {
  if (!sb || !cs.session || linkedTo() !== cs.session.user.id || cs.choice) return
  const r = await fetchRemote()
  if (r === 'error') return emit({ status: 'error' })
  const localAt = getState().updatedAt ?? 0
  if (!r) {
    setBase(null)
    return pushNow()
  }
  const base = baseAt()
  if (base === null) {
    // 예전 버전에서 넘어온 기기: 한 번만 더 새 쪽으로 맞추고 기준을 잡는다
    setBase(r.at)
    if (r.at > localAt) applyRemote(r.data, r.at)
    else if (r.at < localAt) return pushNow()
    return emit({ status: 'idle', lastSync: Date.now() })
  }
  const localChanged = localAt !== base
  if (r.at === base) {
    if (localChanged) return pushNow()
    return emit({ status: 'idle', lastSync: Date.now() })
  }
  // 다른 기기가 클라우드를 바꿨다: 이 기기도 바뀌었으면 묻고, 아니면 받는다
  if (localChanged) return emit({ status: 'idle', choice: { remote: r.data, remoteAt: r.at } })
  applyRemote(r.data, r.at)
  emit({ status: 'idle', lastSync: Date.now() })
}

// 올리기·받기는 한 번에 하나씩 (겹치면 방금 올린 걸 다른 기기 변경으로 착각한다)
let lock: Promise<void> = Promise.resolve()
const serial = (f: () => Promise<void>) => (lock = lock.then(f, f))
export const push = () => serial(pushNow)
export const pull = () => serial(pullNow)

/** 첫 동기화가 서버 연결 실패로 멈췄을 때 다시 시도 */
export function retrySync() {
  if (cs.session && !cs.ready && !cs.choice) void firstSync()
}

let timer: ReturnType<typeof setTimeout> | undefined
let started = false
let handled: string | null = null

/** 앱 시작 때 한 번 */
export function startCloud() {
  if (!sb || started) return
  started = true
  const handle = (session: Session | null) => {
    // 게스트였다가 로그인하면 게스트는 끝 (기록은 첫 동기화로 계정에 올라간다)
    if (session && cs.guest) {
      setGuestFlag(false)
      emit({ guest: false })
    }
    emit({ session, checked: true })
    if (session) void loadMiracle(session.user.id)
    if (!session || handled === session.user.id) return
    handled = session.user.id
    if (linkedTo() === session.user.id) {
      // 이 기기에 이미 이 사용자 기록이 있으니 바로 쓰고, 뒤에서 최신으로 맞춘다
      emit({ ready: true })
      void pull()
    } else void firstSync()
  }
  sb.auth
    .getSession()
    .then(({ data }) => handle(data.session))
    .catch(() => emit({ checked: true }))
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      handled = null
      try {
        localStorage.removeItem(MIRACLE_KEY)
      } catch {
        /* 무시 */
      }
      return emit({ session: null, ready: false, miracle: false })
    }
    handle(session)
  })
  // 기록이 바뀌면 잠깐 모았다가 올린다
  onChange((fromCloud) => {
    if (fromCloud || !cs.session || linkedTo() !== cs.session.user.id) return
    clearTimeout(timer)
    timer = setTimeout(() => void push(), 1500)
  })
  // 앱으로 돌아오면 다른 기기에서 바뀐 게 있는지 확인
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void pull()
    else if (timer) {
      clearTimeout(timer)
      void push()
    }
  })
}
