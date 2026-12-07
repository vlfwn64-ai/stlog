// 친구: 서로 수락한 친구끼리 요약(티어·DOTS·3대·이번 주)만 본다. 체중·세트·메모는 올리지 않는다.
// 서버: supabase/friends.sql (friend_profiles 표 + friend_* 함수)
import { useSyncExternalStore } from 'react'
import { cloudMiracle, sessionUser, supa } from './cloud'
import type { AppState } from './store'
import { getState, onChange, today } from './store'
import { dots, tierInfo, tierOf } from './logic/tiers'
import type { Big3 } from './logic/program'

const LB = 2.20462
const BIG: Big3[] = ['S', 'B', 'D']

/** 친구에게 보이는 요약 (무게는 모두 kg) */
export interface Summary {
  v: 1
  /** 티어 번호 (미라클 9) */
  tier: number
  dots: number
  total: number
  lifts: Record<Big3, number>
  /** 이번 주(월요일부터) 운동한 날 수 */
  week: number
  last: string | null
  /** 30일 동안 3대 변화 (kg) */
  month: number
  /** 3개월 DOTS 추이 (주마다) */
  trend: [string, number][]
}

export interface Me {
  nickname: string
  code: string
  gym: string
}

export interface Friend {
  user_id: string
  nickname: string
  gym: string
  summary: Summary | null
  status: 'pending' | 'accepted'
  incoming: boolean
  /** 서버 명단상 미라클인지 (요약의 티어 9는 이게 참일 때만 믿는다) */
  miracle?: boolean
}

/** 요약은 본인이 올린 값이라, 서버가 미라클이 아니라고 하면 티어 9 대신 DOTS로 정한 티어 */
export const checkMiracle = (f: Friend): Friend =>
  f.summary?.tier === 9 && !f.miracle ? { ...f, summary: { ...f.summary, tier: tierOf(f.summary.dots).i } } : f

const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** n일 전 날짜 (이 기기 날짜 기준, YYYY-MM-DD) */
export const daysBefore = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return day(d)
}
export const weekStart = () => {
  const d = new Date()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return day(d)
}

/** 날짜 d 무렵 3대 합계 (지금 1RM에서 세션 추정 1RM 차이만큼 뺀다) */
function totalAt(s: AppState, d: string): number {
  return BIG.reduce((sum, k) => {
    const xs = s.sessions.filter((x) => x.lift === k && !x.deload && x.e1rm).sort((a, b) => (a.date < b.date ? -1 : 1))
    const now = s.lifts[k].oneRM
    if (!xs.length) return sum + now
    const ref = xs[xs.length - 1].e1rm as number
    const then = ([...xs].reverse().find((x) => x.date <= d) ?? xs[0]).e1rm as number
    return sum + Math.max(0, now + then - ref)
  }, 0)
}

export function makeSummary(s: AppState): Summary | null {
  const b = s.settings.body
  if (!b || !s.onboarded) return null
  const k = s.settings.unit === 'lb' ? 1 / LB : 1
  const kg = (n: number) => Math.round(n * k * 10) / 10
  const total = BIG.reduce((a, x) => a + s.lifts[x].oneRM, 0)
  const t = tierInfo(total, b.weight, b.sex, s.settings.unit)
  const miracle = cloudMiracle() && s.settings.miracle !== false
  const ws = weekStart()
  const dates = [...s.sessions.map((x) => x.date), ...(s.etcLogs ?? []).filter((x) => x.items.length).map((x) => x.date)]
  const week = new Set(dates.filter((d) => d >= ws && d <= today())).size
  const last = dates.reduce<string | null>((a, d) => (!a || d > a ? d : a), null)
  const trend: [string, number][] = []
  for (let w = 12; w >= 0; w--) {
    const d = daysBefore(w * 7)
    trend.push([d, Math.round(dots(totalAt(s, d), b.weight, b.sex, s.settings.unit) * 10) / 10])
  }
  return {
    v: 1,
    tier: miracle ? 9 : t.tier.i,
    dots: Math.round(t.score * 10) / 10,
    total: kg(total),
    lifts: { S: kg(s.lifts.S.oneRM), B: kg(s.lifts.B.oneRM), D: kg(s.lifts.D.oneRM) },
    week,
    last,
    month: kg(total - totalAt(s, daysBefore(30))),
    trend,
  }
}

// ── 이 기기 캐시 ─────────────────────────────
const ME_KEY = 'stlog:me'
const LIST_KEY = 'stlog:friends'
const read = <T,>(key: string, d: T): T => {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : d
  } catch {
    return d
  }
}
const write = (key: string, v: unknown) => {
  try {
    if (v === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* 무시 */
  }
}

interface FState {
  me: Me | null
  list: Friend[]
  /** 서버 표가 아직 없음 (friends.sql 실행 전) */
  missing?: boolean
  loaded: boolean
}
let fs: FState = { me: read<Me | null>(ME_KEY, null), list: read<Friend[]>(LIST_KEY, []), loaded: false }
const subs = new Set<() => void>()
const emit = (p: Partial<FState>) => {
  fs = { ...fs, ...p }
  if ('me' in p) write(ME_KEY, fs.me)
  if ('list' in p) write(LIST_KEY, fs.list)
  subs.forEach((f) => f())
}
export const useFriends = () =>
  useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => fs,
  )

const noTable = (e: { code?: string; message?: string } | null) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || /does not exist|schema cache/i.test(e.message ?? ''))

/** 내 프로필과 친구 목록을 서버에서 받는다 */
export async function loadFriends() {
  const sb = supa()
  const uid = sessionUser()
  if (!sb || !uid) return
  const me = await sb.from('friend_profiles').select('nickname, code, gym').eq('user_id', uid).maybeSingle()
  if (noTable(me.error)) return emit({ missing: true, loaded: true })
  if (!me.error) emit({ me: me.data ? (me.data as Me) : null })
  const r = await sb.rpc('friend_list')
  if (!r.error && r.data) emit({ list: (r.data as Friend[]).map(checkMiracle) })
  emit({ loaded: true, missing: false })
}

/** 닉네임·헬스장 저장 (처음이면 친구 코드가 생긴다) */
export async function saveMe(nickname: string, gym: string): Promise<boolean> {
  const sb = supa()
  const uid = sessionUser()
  if (!sb || !uid) return false
  const summary = makeSummary(getState()) ?? {}
  const { data, error } = await sb
    .from('friend_profiles')
    .upsert({ user_id: uid, nickname: nickname.trim(), gym: gym.trim(), summary, updated_at: new Date().toISOString() })
    .select('nickname, code, gym')
    .single()
  if (error) return false
  emit({ me: data as Me })
  return true
}

/** 내 요약을 올린다 (기록이 바뀌면 잠깐 모았다가) */
export async function pushSummary() {
  const sb = supa()
  const uid = sessionUser()
  // 실험실에서 친구 탭을 끄면 내 요약도 올리지 않는다 (다시 켜면 그 변경으로 바로 올라감)
  if (!sb || !uid || !fs.me || getState().settings.friendsOff) return
  const summary = makeSummary(getState())
  if (!summary) return
  await sb.from('friend_profiles').update({ summary, updated_at: new Date().toISOString() }).eq('user_id', uid)
}

export type RequestResult = 'sent' | 'accepted' | 'already' | 'self' | 'none' | 'error'
export async function requestFriend(code: string): Promise<RequestResult> {
  const sb = supa()
  if (!sb) return 'error'
  const { data, error } = await sb.rpc('friend_request', { p_code: code })
  if (error) return 'error'
  void loadFriends()
  return data as RequestResult
}

export async function respondFriend(id: string, ok: boolean) {
  const sb = supa()
  if (!sb) return
  emit({ list: ok ? fs.list.map((f) => (f.user_id === id ? { ...f, status: 'accepted' as const } : f)) : fs.list.filter((f) => f.user_id !== id) })
  await sb.rpc('friend_respond', { p_id: id, p_ok: ok })
  void loadFriends()
}

export async function removeFriend(id: string) {
  const sb = supa()
  if (!sb) return
  emit({ list: fs.list.filter((f) => f.user_id !== id) })
  await sb.rpc('friend_remove', { p_id: id })
}

/** 로그아웃하면 친구 캐시도 지운다 */
export function clearFriends() {
  emit({ me: null, list: [], loaded: false })
}

// ── 초대 링크 (?friend=CODE) ─────────────────────────────
const INVITE_KEY = 'stlog:invite'
export const inviteLink = (code: string) => `${location.origin}${location.pathname}?friend=${code}`
/** 앱을 열 때 주소에 초대 코드가 있으면 기억해 두고 주소는 정리 */
export function catchInvite() {
  const u = new URL(location.href)
  const c = u.searchParams.get('friend')
  if (!c) return
  write(INVITE_KEY, c.toUpperCase())
  u.searchParams.delete('friend')
  history.replaceState(null, '', u.pathname + u.search + u.hash)
}
export const pendingInvite = () => read<string | null>(INVITE_KEY, null)
export const clearInvite = () => write(INVITE_KEY, null)

let started = false
let timer: ReturnType<typeof setTimeout> | undefined
export function startFriends() {
  if (started) return
  started = true
  catchInvite()
  onChange(() => {
    if (!fs.me || !sessionUser()) return
    clearTimeout(timer)
    timer = setTimeout(() => void pushSummary(), 3000)
  })
}
