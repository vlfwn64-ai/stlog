import { L, dayTitle, monthTitle, setsLabel, weekHead } from '../i18n'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Big3, LiftKey } from '../logic/program'
import { atTest, groupSets, mainSet, repsText, sessionTag } from '../logic/programs'
import type { AppState, SetRow } from '../store'
import { daySlotOf, hasOhp, planOf, progOf, step as stepOf, today, useApp } from '../store'
import { CARD_ORDER, ETC_TH, TH, fmt, md, rpeText, typeName } from '../theme'
import { Elapsed } from './Etc'
import { Confirm, HomeChart, PillTabs, RangeTabs, Sheet, ts } from '../ui'
import { createPortal } from 'react-dom'
import type { Range } from '../ui'
import type { Pt } from '../ui'
import { PREVIEW } from '../config'
import type { Go, Tab, Route } from '../App'
import { FriendsTab } from './Friends'
import { pendingInvite } from '../friends'
import { backToday, prevDay, skipDay } from '../actions'
import { GrowthTiers, HomeTierBig, TierSheet, liftTier, overallTier } from './Tier'
import DaySheet from './DaySheet'
import Menu, { TrainDaysSheet } from './Menu'

/** 종목 색: 3대 또는 ETC */
const col = (k: LiftKey | 'E') => (k === 'E' ? ETC_TH : TH[k])

/** 종목별 추정(세션 e1RM) / 실제(1RM 기록) 점 */
export function liftPoints(s: AppState, lift: LiftKey, mode: 'est' | 'act'): Pt[] {
  if (mode === 'est') {
    const e = byDate(s.sessions.filter((x) => x.lift === lift && x.e1rm)).map((x) => ({ x: ts(x.date), y: x.e1rm as number, date: md(x.date) }))
    // 추정 기록이 아직 없으면 실제 1RM으로 보여준다
    if (e.length) return e
  }
  return byDate(s.rmHistory.filter((x) => x.lift === lift)).map((x) => ({ x: ts(x.date), y: x.rm, date: md(x.date) }))
}

/** 세트 볼륨: 끝낸 본세트(웜업 빼고) 무게 × 든 개수 + 드롭 */
export const setsVolume = (sets: SetRow[]) =>
  sets
    .filter((r) => r.done && r.type !== 'W')
    .reduce((a, r) => a + r.weight * (r.rpe === 'fail' ? (r.got ?? 0) : r.reps) + (r.drops ?? []).reduce((b, d) => b + d.weight * d.reps, 0), 0)

/** 종목별 주간 총볼륨: 훈련한 날마다 그날까지 7일 합 */
export function volumePoints(s: AppState, lift: LiftKey): { t: number; y: number }[] {
  const perDay = new Map<number, number>()
  s.sessions.filter((x) => x.lift === lift).forEach((x) => perDay.set(ts(x.date), (perDay.get(ts(x.date)) ?? 0) + setsVolume(x.sets)))
  const days = [...perDay.keys()].sort((a, b) => a - b)
  return days.map((t) => ({ t, y: Math.round(days.filter((d) => d > t - 7 * 86400000 && d <= t).reduce((a, d) => a + (perDay.get(d) ?? 0), 0)) })).filter((p) => p.y > 0)
}

/** 날짜순 (같은 날은 들어온 순서). 지난 기록을 고치거나 추가해도 그날 자리에 들어간다 */
const byDate = <T extends { date: string }>(l: T[]) => l.map((x, i) => ({ x, i })).sort((a, b) => (a.x.date < b.x.date ? -1 : a.x.date > b.x.date ? 1 : a.i - b.i)).map((a) => a.x)

/** 추정 1RM을 몇 일 묶어서 볼지: 볼륨일·근력일처럼 날마다 횟수가 달라도 숫자가 출렁이지 않게 */
export const EST_WINDOW_DAYS = 14

/** 지금 추정 1RM: 가장 최근 기록 날짜부터 2주 안의 세션 중 가장 큰 값 */
export function latestEst(s: AppState, lift: LiftKey): number | null {
  const l = byDate(s.sessions.filter((x) => x.lift === lift && x.e1rm))
  if (!l.length) return null
  const from = ts(l[l.length - 1].date) - EST_WINDOW_DAYS * 86400000
  return Math.max(...l.filter((x) => ts(x.date) > from).map((x) => x.e1rm as number))
}

const arrowBtn: CSSProperties = { width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 12 }

/** 지금 달에서 off달 떨어진 달 */
const monthAt = (off: number) => {
  const d = new Date()
  const d0 = new Date(d.getFullYear(), d.getMonth() + off, 1)
  return { y: d0.getFullYear(), m: d0.getMonth() }
}

function Calendar({ s, onPick, off, setOff }: { s: AppState; onPick: (date: string) => void; off: number; setOff: (n: number) => void }) {
  // 달이 넘어간 방향 (새 달이 그쪽에서 들어온다)
  const [dir, setDir] = useState<'fromRight' | 'fromLeft' | null>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const move = (n: number) => {
    setDir(n > 0 ? 'fromRight' : 'fromLeft')
    setOff(off + n)
  }
  const base = new Date()
  const d0 = new Date(base.getFullYear(), base.getMonth() + off, 1)
  const y = d0.getFullYear()
  const m = d0.getMonth()
  const days = new Date(y, m + 1, 0).getDate()
  const lead = d0.getDay()
  const byDate = new Map<string, (LiftKey | 'E')[]>()
  const add = (date: string, k: LiftKey | 'E') => byDate.set(date, [...new Set([...(byDate.get(date) ?? []), k])])
  s.sessions.forEach((x) => add(x.date, x.lift))
  s.tests.forEach((x) => add(x.date, x.lift))
  ;(s.etcLogs ?? []).forEach((x) => x.items.length && add(x.date, 'E'))
  const key = (d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const todayKey = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`
  // 앞으로의 계획 (보고 있는 달 끝까지). 기록이 바뀌면 다시 그려져 바로 반영
  const plan = todayKey <= key(days) ? planOf(s, key(days)) : new Map<string, LiftKey[]>()
  const [picking, setPicking] = useState(false)
  return (
    <>
    {picking && (
      <MonthPicker
        y={y}
        m={m}
        has={(yy, mm) => [...byDate.keys()].some((k) => k.startsWith(`${yy}-${String(mm + 1).padStart(2, '0')}`))}
        onPick={(yy, mm) => {
          setPicking(false)
          const n = (yy - base.getFullYear()) * 12 + (mm - base.getMonth()) - off
          if (n !== 0) move(n)
        }}
        onClose={() => setPicking(false)}
      />
    )}
    <section
      onTouchStart={(e) => {
        const t = e.touches[0]
        swipe.current = { x: t.clientX, y: t.clientY }
      }}
      onTouchEnd={(e) => {
        const st0 = swipe.current
        swipe.current = null
        if (!st0) return
        const t = e.changedTouches[0]
        const dx = t.clientX - st0.x
        const dy = t.clientY - st0.y
        // 옆으로 확실히 민 경우만 (세로 스크롤과 구분). 왼쪽으로 밀면 다음 달
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
        // 달력을 민 건 달 넘기기 (탭은 안 바뀌게)
        e.stopPropagation()
        move(dx < 0 ? 1 : -1)
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        {/* 누르면 몇 년 몇 월로 갈지 고르는 팝업 */}
        <button onClick={() => setPicking(true)} aria-label={L(`${monthTitle(y, m)}, 다른 달 고르기`, `${monthTitle(y, m)}, pick a month`)} style={{ display: 'flex', alignItems: 'center', gap: 4, height: 44 }}>
          <h2 className="num" style={{ fontSize: 17, fontWeight: 700 }}>
            {monthTitle(y, m)}
          </h2>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--mute)' }}>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {/* 다른 달을 보고 있을 때만: 오늘로 */}
          {off !== 0 && (
            <button onClick={() => move(-off)} style={{ height: 32, padding: '0 10px', borderRadius: 8, background: 'var(--fill)', fontSize: 13, fontWeight: 700, color: 'var(--ink2)', marginRight: 4 }}>
              {L('오늘', 'Today')}
            </button>
          )}
          <button style={arrowBtn} aria-label={L('이전 달', 'Previous month')} onClick={() => move(-1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </button>
          <button style={arrowBtn} aria-label={L('다음 달', 'Next month')} onClick={() => move(1)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>
      <div key={off} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center', animation: dir ? `${dir} 240ms cubic-bezier(0.2,0.8,0.2,1) both` : undefined }}>
        {weekHead().map((w, wi) => (
          <span key={wi} style={{ fontSize: 12, color: 'var(--mute)', paddingBottom: 2 }}>
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={'e' + i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const k = key(i + 1)
          const lifts = byDate.get(k) ?? []
          const bg =
            lifts.length === 0
              ? 'transparent'
              : lifts.length === 1
                ? col(lifts[0]).acc
                : `linear-gradient(135deg, ${lifts.map((l, j) => `${col(l).acc} ${(j / lifts.length) * 100}% ${((j + 1) / lifts.length) * 100}%`).join(', ')})`
          const fg = lifts.length === 1 ? col(lifts[0]).on : lifts.length ? '#ffffff' : 'var(--ink)'
          return (
            <span
              key={k}
              className="num"
              role="button"
              aria-label={lifts.length ? L(`${m + 1}월 ${i + 1}일 기록 보기`, `View ${k}`) : L(`${m + 1}월 ${i + 1}일`, k)}
              onClick={() => onPick(k)}
              style={{
                cursor: 'pointer',
                height: 36,
                borderRadius: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                fontSize: 14,
                fontWeight: k === todayKey || lifts.length ? 700 : 500,
                background: bg,
                color: fg,
                boxShadow: k === todayKey && !lifts.length ? 'inset 0 0 0 2px var(--ink)' : undefined,
              }}
            >
              {i + 1}
              {!lifts.length && plan.has(k) && (
                <span aria-label={L('계획', 'Plan')} style={{ display: 'flex', gap: 2 }}>
                  {(plan.get(k) as LiftKey[]).map((l) => (
                    <span key={l} style={{ width: 5, height: 5, borderRadius: 999, background: col(l).acc }} />
                  ))}
                </span>
              )}
            </span>
          )
        })}
      </div>
    </section>
    </>
  )
}

/** 몇 년 몇 월로 갈지 (기록 있는 달은 점) */
function MonthPicker({ y, m, has, onPick, onClose }: { y: number; m: number; has: (y: number, m: number) => boolean; onPick: (y: number, m: number) => void; onClose: () => void }) {
  const [yy, setYy] = useState(y)
  const now = new Date()
  // 달력은 스크롤 영역 안에 있어서, 팝업은 화면 전체(.app)에 띄운다
  return createPortal(
    <Sheet onClose={onClose} title={L('달 고르기', 'Pick a month')} gap={16}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <button style={arrowBtn} aria-label={L('이전 해', 'Previous year')} onClick={() => setYy(yy - 1)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <span className="num" style={{ fontSize: 20, fontWeight: 700, minWidth: 90, textAlign: 'center' }}>
          {L(`${yy}년`, String(yy))}
        </span>
        <button style={arrowBtn} aria-label={L('다음 해', 'Next year')} onClick={() => setYy(yy + 1)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
        {Array.from({ length: 12 }, (_, i) => {
          const on = yy === y && i === m
          const isNow = yy === now.getFullYear() && i === now.getMonth()
          return (
            <button
              key={i}
              onClick={() => onPick(yy, i)}
              aria-current={on ? 'true' : undefined}
              style={{ height: 56, borderRadius: 12, background: on ? 'var(--ink)' : 'var(--fill2)', color: on ? 'var(--onInk)' : 'var(--ink)', fontSize: 15, fontWeight: on || isNow ? 700 : 600, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, boxShadow: isNow && !on ? 'inset 0 0 0 2px var(--ink)' : undefined }}
            >
              {L(`${i + 1}월`, monthTitle(yy, i).split(' ')[0].slice(0, 3))}
              <span aria-hidden="true" style={{ width: 5, height: 5, borderRadius: 3, background: has(yy, i) ? (on ? 'var(--onInk)' : 'var(--ink2)') : 'transparent' }} />
            </button>
          )
        })}
      </div>
    </Sheet>,
    document.querySelector('.app') ?? document.body,
  )
}

const EASE = 'cubic-bezier(0.2,0.8,0.2,1)'

const TABS: { k: Tab; ko: string; en: string; icon: string }[] = [
  { k: 'friends', ko: '친구', en: 'Friends', icon: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 3.5a4 4 0 0 1 0 7M18 14a6 6 0 0 1 4 6v1' },
  { k: 'grow', ko: '성장', en: 'Progress', icon: 'M4 19h16M6 15l4-4 3 3 5-6M15 8h3v3' },
  { k: 'home', ko: '홈', en: 'Home', icon: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z' },
  { k: 'rec', ko: '기록', en: 'Log', icon: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M9 3v4M15 3v4' },
  { k: 'menu', ko: '메뉴', en: 'Menu', icon: 'M4 7h16M4 12h16M4 17h16' },
]

/** 미리보기 빌드 표시 */
/** 미리보기(베타) 표시. 누르면 캐시를 건너뛰고 최신 버전으로 새로고침 (Pages가 index.html을 몇 분 캐시해서) */
export function PreviewTag() {
  const build = import.meta.env.VITE_BUILD as string | undefined
  return (
    <button
      onClick={() => location.replace(`${import.meta.env.BASE_URL}?v=${Date.now()}`)}
      aria-label={L('미리보기 최신 버전으로 새로고침', 'Reload the latest preview')}
      style={{ height: 20, padding: '0 7px', borderRadius: 6, background: '#FFF3D6', color: '#8A5F00', fontSize: 11, fontWeight: 700, lineHeight: '20px', alignSelf: 'center', display: 'inline-flex', gap: 4 }}
    >
      {L('미리보기', 'Preview')}
      {build && <span style={{ fontWeight: 500 }}>{build}</span>}
      <span aria-hidden="true">↻</span>
    </button>
  )
}

/** 시트·팝업·새 페이지(프로그램 자세히 등) 안에서 민 건 탭 넘기기로 안 본다 */
const inSheet = (e: { target: EventTarget }) => e.target instanceof Element && !!e.target.closest('.sheet-wrap, [role="dialog"]')

/** 기록 탭 목록 한 줄: 세션 대표 세트 */
function sessionLine(x: AppState['sessions'][number], u: string): string {
  if (x.deload) return L('디로드', 'Deload')
  const m = x.sets.filter((r) => r.type !== 'W' && r.done).reduce<(typeof x.sets)[number] | undefined>((a, r) => (!a || r.weight > a.weight ? r : a), undefined)
  if (!m) return setsLabel(0)
  return `${fmt(m.weight)}${u} × ${m.reps}${m.rpe !== undefined ? ` · ${rpeText(m)}` : ''}`
}

type Rect = { x: number; y: number; w: number; h: number }
/** 홈 위에 펼치는 종목 카드: 어떤 종목인지와, 카드 안에 그릴 종목 화면 (App이 고른다) */
export type CardSpec = { k: LiftKey | 'E' | 'T'; color?: string; render: (go: Go) => ReactNode }
/** 카드에서 이 화면으로 가면 종목 색이 버튼에서 화면 전체로 번진 뒤 넘어간다 */
const WIPE_TO: Route['name'][] = ['workout', 'test', 'etcLobby', 'etcWorkout']
const noMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Home({ go, tab: tab0, card }: { go: Go; tab?: Tab; card?: CardSpec }) {
  const s = useApp()
  // 실험실에서 친구 탭을 끌 수 있다
  const tabs = s.settings.friendsOff ? TABS.filter((x) => x.k !== 'friends') : TABS
  const first = tab0 ?? (pendingInvite() ? 'friends' : 'home')
  const [tab, setTabRaw] = useState<Tab>(first === 'friends' && s.settings.friendsOff ? 'home' : first)
  const [slide, setSlide] = useState<'fromRight' | 'fromLeft' | null>(null)
  const [tierOpen, setTierOpen] = useState<false | 'all' | Big3>(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const setTab = (t: Tab) => {
    if (t === tab) return
    const order = tabs.map((x) => x.k)
    setSlide(order.indexOf(t) > order.indexOf(tab) ? 'fromRight' : 'fromLeft')
    setTabRaw(t)
  }
  /** 왼쪽으로 밀면 오른쪽 탭, 오른쪽으로 밀면 왼쪽 탭 */
  const shiftTab = (n: number) => {
    const order = tabs.map((x) => x.k)
    const i = order.indexOf(tab) + n
    if (i >= 0 && i < order.length) setTab(order[i])
  }
  const [mode, setMode] = useState<'vol' | 'est' | 'act'>('est')
  const [range, setRange] = useState<Range>('3m')
  const [day, setDay] = useState<string | null>(null)
  /** 기록 탭 달력이 보고 있는 달 (이번 달에서 몇 달 떨어졌나) */
  const [calOff, setCalOff] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const u = s.settings.unit
  const lastEtc = (s.etcLogs ?? []).filter((x) => x.items.length).slice(-1)[0]
  const ohp = ohpCard(s)
  const MODES = ['vol', 'est', 'act'] as const
  const toggle = () => setMode(MODES[(MODES.indexOf(mode) + 1) % 3])
  const series = (['S', 'B', 'D'] as LiftKey[]).map((k) => ({ lift: k, pts: mode === 'vol' ? volumePoints(s, k) : liftPoints(s, k, mode).map((p) => ({ t: p.x, y: p.y })) }))
  const val = (k: LiftKey) => (mode === 'est' ? (latestEst(s, k) ?? s.lifts[k].oneRM) : s.lifts[k].oneRM)
  /** 총볼륨: 오늘까지 7일 3대 합 */
  const weekVol = (() => {
    const from = ts(today()) - 7 * 86400000
    return Math.round(s.sessions.filter((x) => x.lift !== 'O' && ts(x.date) > from).reduce((a, x) => a + setsVolume(x.sets), 0))
  })()
  const sum = mode === 'vol' ? weekVol : CARD_ORDER.reduce((a, k) => a + val(k), 0)
  /** 기록 탭 목록: 달력에 보이는 달의 세션과 1RM 테스트, 최근 것부터 */
  const cal = monthAt(calOff)
  const calKey = `${cal.y}-${String(cal.m + 1).padStart(2, '0')}`
  // 시각(at)이 없는 기록은 넣은 순서(n)로. 같은 날에는 먼저 한 운동이 위로
  const history = [
    ...s.sessions.map((x, n) => ({ id: x.id, date: x.date, lift: x.lift as LiftKey | 'E', tag: sessionTag(x), text: sessionLine(x, u), at: x.start ?? x.end, n })),
    ...(s.etcLogs ?? []).filter((x) => x.items.length).map((x, n) => ({ id: x.id, date: x.date, lift: 'E' as const, tag: L(`${x.items.length}종목`, `${x.items.length} exercises`), text: x.items.map((it) => L(it.ex.ko, it.ex.en)).join(' · '), at: x.start || undefined, n: 1e6 + n })),
    ...s.tests.map((x, n) => ({ id: x.id, date: x.date, lift: x.lift as LiftKey | 'E', tag: L('1RM 테스트', '1RM test'), text: `${x.attempts.map((a) => `${fmt(a.weight)} ${a.ok ? '✓' : '✗'}`).join(' · ')}`, at: x.at, n: 2e6 + n })),
  ]
    .filter((x) => x.date.startsWith(calKey))
    .sort((x, y) => (x.date !== y.date ? (x.date < y.date ? 1 : -1) : (x.at ?? Infinity) - (y.at ?? Infinity) || x.n - y.n))
  /** 날짜별로 묶기 (최근 날짜 먼저, 그날 안에서는 먼저 한 운동 먼저) */
  const days: { date: string; items: typeof history }[] = []
  for (const h of history) {
    const last = days[days.length - 1]
    if (last && last.date === h.date) last.items.push(h)
    else days.push({ date: h.date, items: [h] })
  }

  /* ───── 종목 카드 (목업 ExpandPlay): 칸을 누르면 그 칸이 네모 그대로 커져 화면을 덮는다. 하단 탭은 그대로 ───── */
  const navRef = useRef<HTMLElement>(null)
  /** 'edge' = 아직 안 펼침 (종목 카드는 화면 아래에, 티어 카드는 누른 자리 크기) */
  const [cardPh, setCardPh] = useState<'edge' | 'open'>('open')
  const [full, setFull] = useState<Rect | null>(null)
  /** 아래로 내리는 중인 거리 */
  const [drag, setDrag] = useState(0)
  const [dragging, setDragging] = useState(false)
  const dragSt = useRef<{ x: number; y: number; down: boolean | null } | null>(null)
  /** 카드 안에서 마지막으로 누른 버튼 (훈련 시작 색이 여기서 번진다) */
  const tapBtn = useRef<HTMLElement | null>(null)
  const [wipe, setWipe] = useState<null | { r: Rect; color: string; label: string; ph: 0 | 1 | 2 }>(null)
  const cardK = card?.k
  const rel = (el: Element): Rect => {
    const r0 = root.current!.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    return { x: r.left - r0.left, y: r.top - r0.top, w: r.width, h: r.height }
  }
  /** 홈 3대 티어 카드 (펼친 카드 윗선이 이 높이를 넘지 않는다) */
  const tierBox = useRef<HTMLDivElement>(null)
  const measureFull = (): Rect | null => {
    const el = root.current
    const nav = navRef.current
    if (!el || !nav) return null
    const tb = tierBox.current
    const top = tb ? rel(tb).y : (parseFloat(getComputedStyle(el).paddingTop) || 0) + 12
    return { x: 12, y: top, w: el.clientWidth - 24, h: el.clientHeight - top - nav.offsetHeight }
  }
  /** 티어 카드는 하단 탭과 떨어져 아래도 둥글다 */
  const TIER_GAP = 12
  /** 티어 카드가 처음 보이는 모양 (누른 자리 clip-path)과 처음 색 */
  const [tierClip, setTierClip] = useState<{ clip: string; from: string } | null>(null)
  /** 다음에 뜨는 카드를 펼치는 효과와 함께 연다. 시작 모양은 카드가 그려지기 전에(누를 때) 정해 둬야 지난 자리에서 날아오지 않는다 */
  const animNext = useRef(false)
  const startAnim = () => {
    animNext.current = true
    setCardPh('edge')
  }

  const [daysOpen, setDaysOpen] = useState(false)
  const plan = daySlotOf(s)
  /** 오늘 날에 없는 종목 칸 (지금 기록 중이면 그대로) */
  // 정해 둔 종목이 없는 날(내 주간 표의 빈 요일)은 4종목 모두 열림
  const dim = (k: LiftKey) => plan.slot.lifts.length > 0 && !plan.slot.lifts.includes(k) && s.active?.lift !== k
  /** 종목 칸: 누른 칸과 상관없이 카드가 아래에서 올라온다 */
  /** 오늘 계획에 없는 종목을 누르면 먼저 묻는다 */
  const [offPlan, setOffPlan] = useState<LiftKey | null>(null)
  // 다음 날로 넘긴 동안은 종목·ETC 버튼이 눌리지 않는다 (기록 중인 것 제외)
  const tryOpen = (k: LiftKey | 'E') => (s.daySkip && (k === 'E' ? !s.etcActive : s.active?.lift !== k) ? undefined : k !== 'E' && dim(k) ? setOffPlan(k) : open(k))
  const open = (k: LiftKey | 'E') => {
    if (k !== 'E' && s.active?.lift === k) return go({ name: 'workout' })
    if (k === 'E' && s.etcActive) return go({ name: 'etcLobby' })
    if (!noMotion()) {
      setTierClip(null)
      startAnim()
    }
    go(k === 'E' ? { name: 'etc', from: 'home' } : { name: 'lift', lift: k, from: 'home' })
  }

  // 카드가 처음 뜰 때 (다른 화면에서 돌아오면 바로 펼친 채)
  const cardOn = !!cardK
  useLayoutEffect(() => {
    if (!cardOn) return
    if (cardK !== 'T') setTabRaw('home')
    setFull(measureFull())
    setDrag(0)
    if (animNext.current) {
      animNext.current = false
      requestAnimationFrame(() => requestAnimationFrame(() => setCardPh('open')))
    } else setCardPh('open')
    const onResize = () => setFull(measureFull())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardOn])

  /** 카드 닫기: 아래로 내려가며 홈으로 */
  const closeCard = () => {
    if (noMotion() || cardPh !== 'open') return go({ name: 'home' })
    setDragging(false)
    setDrag((full?.h ?? 800) + 40)
    setTimeout(() => go({ name: 'home' }), 320)
  }

  /** 티어 화면도 홈 위 카드로: 누른 자리(3대 티어 카드 · 종목 티어 칸)에서 확대되어 나온다 */
  const tierGo: Go = (r) => {
    if (r.name !== 'tierview') return go(r)
    const t = r.lift ? liftTier(s, r.lift) : overallTier(s)
    const f0 = measureFull()
    const b = tapBtn.current
    if (t && f0 && b?.isConnected && !noMotion()) {
      const f = { ...f0, h: f0.h - TIER_GAP }
      const x = rel(b)
      const top = x.y - f.y
      const left = x.x - f.x
      const bg = getComputedStyle(b).backgroundColor
      setTierClip({ clip: `inset(${top}px ${f.w - left - x.w}px ${f.h - top - x.h}px ${left}px round 14px)`, from: bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent' ? t.tier.deep : bg })
      startAnim()
    }
    go({ ...r, intro: true })
  }

  /** 카드 안 화면이 부르는 go: 홈은 카드 닫기, 훈련 시작 같은 화면은 색이 번진 뒤 넘어간다 */
  const cardGo: Go = (r) => {
    if (r.name === 'home') return closeCard()
    const b = tapBtn.current
    if (WIPE_TO.includes(r.name) && b && b.isConnected && cardK && cardK !== 'T' && !noMotion()) {
      const th = cardK === 'E' ? ETC_TH : TH[cardK]
      setWipe({ r: rel(b), color: th.acc, label: b.textContent ?? '', ph: 0 })
      requestAnimationFrame(() => requestAnimationFrame(() => setWipe((w) => w && { ...w, ph: 1 })))
      setTimeout(() => setWipe((w) => w && { ...w, ph: 2 }), 480)
      setTimeout(() => go(r), 860)
      return
    }
    go(r)
  }

  // 홈은 스크롤이 잠겨 있어서, 넘치면 티어 카드부터 단계별로 줄여 한 화면에 맞춘다 (0 보통 → 3 종목 티어 칸 숨김, 4면 스크롤 허용)
  const mainRef = useRef<HTMLElement>(null)
  const [fit, setFit] = useState(0)
  /** 한 번 되돌렸다가 다시 넘치면 그 뒤로는 되돌리지 않는다 (왔다 갔다 막기) */
  const stepped = useRef<'none' | 'down' | 'locked'>('none')
  useEffect(() => {
    const reset = () => {
      stepped.current = 'none'
      setFit(0)
    }
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [])
  useLayoutEffect(() => {
    const m = mainRef.current
    if (tab !== 'home' || !m) return
    const check = () => {
      if (m.scrollHeight > m.clientHeight + 1) {
        if (stepped.current === 'down') stepped.current = 'locked'
        return setFit((f) => Math.min(4, f + 1))
      }
      // 티어 카드가 늘어나 남는 높이가 충분하면 한 단계 되돌린다 (처음 그릴 때 잠깐 좁았던 경우 등)
      const c = m.querySelector<HTMLElement>('[data-tier-center]')
      if (!c || fit === 0 || fit >= 4 || stepped.current === 'locked') return
      const used = Array.from(c.children).reduce((a, el) => a + el.getBoundingClientRect().height, 0) + 5 * Math.max(0, c.children.length - 1)
      const slack = c.clientHeight - used
      // 한 단계 되돌릴 때 더 필요한 높이 (+ 여유 20px)
      const need = [0, 115, 85, 140][fit]
      if (slack > need) {
        stepped.current = 'down'
        setFit((f) => Math.max(0, f - 1))
      }
    }
    check()
    const ro = new ResizeObserver(check)
    ro.observe(m)
    Array.from(m.children).forEach((c) => ro.observe(c))
    return () => ro.disconnect()
  }, [tab, fit, s.settings.body])

  return (
    <div className="screen" ref={root}>
      {/* 위쪽 ST LOG 줄은 없앰 (설정은 하단 탭 맨 오른쪽) */}
      {tab === 'menu' ? (
        <div
          key="menu"
          onTouchStart={(e) => {
            const t = e.touches[0]
            swipe.current = inSheet(e) ? null : { x: t.clientX, y: t.clientY }
          }}
          onTouchEnd={(e) => {
            const st0 = swipe.current
            swipe.current = null
            if (!st0) return
            const t = e.changedTouches[0]
            const dx = t.clientX - st0.x
            const dy = t.clientY - st0.y
            if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
            shiftTab(dx < 0 ? 1 : -1)
          }}
          style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', animation: slide ? `${slide} 260ms cubic-bezier(0.2,0.8,0.2,1) both` : undefined }}
        >
          <Menu go={go} embedded />
        </div>
      ) : (
      <main
        key={tab}
        ref={mainRef}
        className="scroll"
        onTouchStart={(e) => {
          const t = e.touches[0]
          swipe.current = inSheet(e) ? null : { x: t.clientX, y: t.clientY }
        }}
        onTouchEnd={(e) => {
          const st0 = swipe.current
          swipe.current = null
          if (!st0) return
          const t = e.changedTouches[0]
          const dx = t.clientX - st0.x
          const dy = t.clientY - st0.y
          if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
          shiftTab(dx < 0 ? 1 : -1)
        }}
        style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16, padding: '12px 20px 20px', overflowY: tab === 'home' && fit < 4 ? 'hidden' : undefined, animation: slide ? `${slide} 260ms cubic-bezier(0.2,0.8,0.2,1) both` : undefined }}
      >
        {tab === 'friends' && <FriendsTab go={go} />}
        {tab === 'grow' && (
          <>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: 17, fontWeight: 700, display: 'flex', alignItems: 'baseline', gap: 8 }}>
              {L('3대 기록', 'Big 3')}
              <span className="num" style={{ fontSize: 13, fontWeight: 500, color: 'var(--mute)' }}>
                {mode === 'vol' ? L('최근 7일', 'Last 7 days') : L('합계', 'Total')} {fmt(sum)}
                {u}
              </span>
            </h2>
            <PillTabs options={[L('총볼륨', 'Volume'), L('추정', 'Est.'), L('실제', 'Actual')]} value={MODES.indexOf(mode)} onChange={(i) => setMode(MODES[i])} label={L('그래프 기준', 'Chart basis')} />
          </div>
          <button type="button" onClick={toggle} aria-label={L('눌러서 총볼륨 · 추정 · 실제 전환', 'Tap to switch volume, estimated and actual')} style={{ display: 'block', width: '100%' }}>
            <HomeChart series={series} range={range} />
          </button>
          <RangeTabs value={range} options={['1m', '3m', '6m', '1y', 'all']} onChange={setRange} />
        </section>
            <GrowthTiers s={s} go={go} onOpen={(k) => setTierOpen(k ?? 'all')} />
          </>
        )}
        {tab === 'home' && (
          <>
            {/* 티어 카드가 남는 높이를 채워서, 훈련 기록하기는 하단 탭 바로 위에 붙는다 */}
            <div style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column' }}>
              <div ref={tierBox} style={{ flex: 1, display: 'flex', flexDirection: 'column' }} onPointerDownCapture={(e) => (tapBtn.current = e.target instanceof Element ? e.target.closest('button') : null)}>
                <HomeTierBig s={s} go={tierGo} fit={fit} grow />
              </div>
            </div>
        <section>
          <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'baseline', gap: 8 }}>
            {L('훈련 기록하기', 'Log a workout')}
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--mute)' }}>{dayTitle(today())}</span>
            {PREVIEW && <PreviewTag />}
          </h2>
          {/* 요일 템플릿: 오늘 할 날에 없는 종목 칸은 회색 바탕 + 종목색 글씨. 자유 기록은 내 주간 표가 있을 때만 */}
          {(progOf(s).id !== 'free' || !!s.settings.weekPlan) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 14, fontWeight: 600 }}>
            {/* 누르면 훈련 요일 바꾸기 */}
            <button onClick={() => setDaysOpen(true)} aria-label={L('훈련 요일 바꾸기', 'Change training days')} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, padding: '4px 0' }}>
              <span style={{ color: 'var(--mute)' }}>{plan.started ? L('오늘', 'Today') : L('이번', 'This')}</span>
              <span>{plan.slot.name()}</span>
              <span style={{ display: 'flex', gap: 4 }}>
                {plan.slot.lifts.map((k) => (
                  <span key={k} style={{ padding: '2px 8px', borderRadius: 999, background: TH[k].acc, color: TH[k].on, fontSize: 12, fontWeight: 700 }}>
                    {k === 'O' ? 'OHP' : k}
                  </span>
                ))}
              </span>
            </button>
            {daysOpen && <TrainDaysSheet onClose={() => setDaysOpen(false)} />}
            {offPlan && (
              <Confirm
                lift={offPlan}
                eyebrow={plan.slot.name()}
                title={L(`${TH[offPlan].name}는 ${plan.started ? '오늘' : '이번'} 계획에 없어요`, `${TH[offPlan].title} isn't in ${plan.started ? "today's" : 'this'} plan`)}
                rows={plan.slot.lifts.map((k) => [L(TH[k].name, TH[k].title), planText(s, k)])}
                warn={
                  s.settings.weekPlan
                    ? L(`이번 주 다음 계획에서 ${TH[offPlan].name}를 빼요.`, `${TH[offPlan].title} comes off its next planned day this week.`)
                    : L(`${TH[offPlan].name}가 있는 날로 계획을 다시 맞춰요.`, `The plan moves to the day with ${TH[offPlan].title}.`)
                }
                cta={L('그래도 하기', 'Do it anyway')}
                onCancel={() => setOffPlan(null)}
                onOk={() => {
                  const k = offPlan
                  setOffPlan(null)
                  open(k)
                }}
              />
            )}
            {!!s.daySkip && (
              <button onClick={prevDay} style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 600, color: 'var(--mute)', padding: '4px 8px' }}>
                ‹ {L('이전 날로', 'Back')}
              </button>
            )}
            {!!s.daySkip && (
              <button onClick={backToday} style={{ fontSize: 13, fontWeight: 700, padding: '4px 8px' }}>
                {L('오늘', 'Today')}
              </button>
            )}
            <button onClick={skipDay} style={{ marginLeft: s.daySkip ? 0 : 'auto', fontSize: 13, fontWeight: 600, color: 'var(--mute)', padding: '4px 0 4px 8px' }}>
              {L('다음 날로', 'Next day')} ›
            </button>
          </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {CARD_ORDER.map((k) => (
              <button
                key={k}
                onClick={() => tryOpen(k)}
                style={{ borderRadius: 16, background: TH[k].acc, color: TH[k].on, padding: 14, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8, minHeight: fit >= 2 ? 118 : 140, ...(dim(k) ? { background: 'var(--fill2)', color: TH[k].text } : {}) }}
              >
                <CardFace k={k} est={cardEst(s, k)} live={s.active?.lift === k} main={mainText(s, k)} />
              </button>
            ))}
          </div>
          {/* OHP는 늘 있다: 왼쪽 OHP · 오른쪽 ETC (목업 9번 줄) */}
          <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            <HalfCard
              bg={dim('O') ? 'var(--fill2)' : TH.O.acc}
              fg={dim('O') ? TH.O.text : TH.O.on}
              name="OHP"
              small={s.active?.lift === 'O' ? L('기록 중', 'In progress') : ohp.small}
              big={ohp.big}
              height={fit >= 2 ? 56 : 64}
              label={L('OHP 훈련', 'OHP workout')}
              onClick={() => tryOpen('O')}
            />
            <HalfCard
              bg={ETC_TH.acc}
              fg={ETC_TH.on}
              name="ETC"
              small={s.etcActive ? L('진행 중', 'Live') : lastEtc ? L(`지난번 ${md(lastEtc.date)}`, `Last ${md(lastEtc.date)}`) : L('자유 훈련', 'Freestyle')}
              big={s.etcActive ? <Elapsed start={s.etcActive.start} size={15} /> : lastEtc ? L(`${lastEtc.items.length}종목`, `${lastEtc.items.length} exercises`) : L('시작하기', 'Start')}
              height={fit >= 2 ? 56 : 64}
              label={L('자유 훈련', 'Free training')}
              arrow
              onClick={() => tryOpen('E')}
            />
          </div>
        </section>
          </>
        )}
        {tab === 'rec' && (
          <>
            <Calendar s={s} onPick={setDay} off={calOff} setOff={setCalOff} />
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700 }}>{L(`${cal.m + 1}월 기록`, `${monthTitle(cal.y, cal.m)}`)}</h2>
              {history.length === 0 && <p style={{ fontSize: 14, color: 'var(--mute)', padding: '8px 4px' }}>{L('이 달에는 기록이 없어요.', 'Nothing logged this month.')}</p>}
              {days.map((d) => (
                <button key={d.date} onClick={() => setDay(d.date)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 14, background: 'var(--fill2)', textAlign: 'left' }}>
                  <span className="num" style={{ width: 40, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', alignSelf: 'flex-start', paddingTop: 2 }}>
                    <span style={{ fontSize: 15, fontWeight: 700 }}>{L(`${+d.date.slice(8, 10)}일`, `${+d.date.slice(8, 10)}`)}</span>
                    <span style={{ fontSize: 11, color: 'var(--mute)' }}>{weekHead()[new Date(d.date + 'T12:00:00').getDay()]}</span>
                  </span>
                  {/* 그날 한 운동들 (먼저 한 것 위로) */}
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {d.items.map((h) => (
                      <span key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ width: 28, height: 28, flexShrink: 0, borderRadius: 8, background: col(h.lift).acc, color: col(h.lift).on, fontSize: h.lift === 'E' ? 11 : 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{h.lift === 'E' ? 'ETC' : h.lift}</span>
                        <span style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                          <span style={{ fontSize: 14, fontWeight: 700 }}>
                            {col(h.lift).name}{' '}
                            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--mute)' }}>{h.tag}</span>
                          </span>
                          <span className="num" style={{ fontSize: 13, color: 'var(--sub)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {h.text}
                          </span>
                        </span>
                      </span>
                    ))}
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8B95A1" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </button>
              ))}
            </section>
          </>
        )}
      </main>

      )}
      <nav ref={navRef} aria-label={L('탭', 'Tabs')} style={{ position: 'relative', zIndex: 7, display: 'grid', gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`, borderTop: '1px solid var(--line)', background: 'var(--bg)', padding: '6px 8px var(--safe-bot)' }}>
        {tabs.map((t) => {
          const on = t.k === tab
          return (
            <button key={t.k} aria-current={on ? 'page' : undefined} onClick={() => (!card ? setTab(t.k) : t.k === 'home' ? closeCard() : (go({ name: 'home' }), setTab(t.k)))} style={{ height: 50, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, color: on ? 'var(--ink)' : 'var(--faint)' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={t.icon} />
              </svg>
              <span style={{ fontSize: 11, fontWeight: on ? 700 : 500 }}>{L(t.ko, t.en)}</span>
            </button>
          )
        })}
      </nav>

      {card && full && (() => {
        const th = card.k === 'T' ? null : card.k === 'E' ? ETC_TH : TH[card.k]
        const shut = cardPh !== 'open'
        const ease = `380ms ${EASE}`
        return (
          <>
            <button aria-label={L('카드 닫기', 'Close card')} onClick={closeCard} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: full.y + full.h, zIndex: 5, background: 'rgba(0,0,0,0.28)', opacity: shut ? 0 : Math.max(0.2, 1 - drag / 400), transition: dragging ? 'none' : 'opacity 300ms ease' }} />
            <section
              aria-label={th ? L(`${th.name} · 아래로 내려 닫기`, `${th.name} · pull down to close`) : L('티어 · 아래로 내려 닫기', 'Tier · pull down to close')}
              onPointerDownCapture={(e) => (tapBtn.current = e.target instanceof Element ? e.target.closest('button') : null)}
              onTouchStart={(e) => {
                const sc = e.target instanceof Element ? e.target.closest('.scroll') : null
                // 시트 안이거나 목록을 내려 본 상태면 카드를 끌지 않는다
                dragSt.current = inSheet(e) || (sc && sc.scrollTop > 0) ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, down: null }
              }}
              onTouchMove={(e) => {
                const d = dragSt.current
                if (!d) return
                const dx = e.touches[0].clientX - d.x
                const dy = e.touches[0].clientY - d.y
                if (d.down === null && Math.hypot(dx, dy) > 8) {
                  d.down = dy > Math.abs(dx)
                  if (d.down) setDragging(true)
                }
                if (d.down) setDrag(Math.max(0, dy))
              }}
              // 아이폰은 스크롤이 손가락을 가져가면 touchend 대신 touchcancel을 보낸다 → 그때도 제자리로
              onTouchCancel={() => {
                dragSt.current = null
                setDragging(false)
                setDrag(0)
              }}
              onTouchEnd={() => {
                const d = dragSt.current
                dragSt.current = null
                if (!d?.down) return
                setDragging(false)
                if (drag > 110) closeCard()
                else setDrag(0)
              }}
              style={!th ? {
                // 티어 카드: 자리는 그대로, 처음 모양(누른 칸 / 맨 위 한 줄)에서 카드 전체로 채워진다
                position: 'absolute',
                zIndex: 6,
                left: full.x,
                top: full.y,
                width: full.w,
                height: full.h - TIER_GAP,
                transform: drag ? `translateY(${drag}px)` : undefined,
                borderRadius: 24,
                background: shut && tierClip ? tierClip.from : card.color,
                overflow: 'hidden',
                clipPath: shut && tierClip ? tierClip.clip : 'inset(0px 0px 0px 0px round 24px)',
                transition: dragging ? 'none' : `clip-path 460ms cubic-bezier(0.65,0,0.35,1), background-color 380ms ease, transform 300ms ${EASE}`,
              } : {
                position: 'absolute',
                zIndex: 6,
                left: full.x,
                top: full.y,
                width: full.w,
                height: full.h,
                transform: shut ? `translateY(${full.h}px)` : drag ? `translateY(${drag}px)` : undefined,
                borderStyle: 'solid',
                borderColor: th.acc,
                borderWidth: '3px 3px 0',
                borderRadius: '24px 24px 0 0',
                background: 'var(--bg)',
                overflow: 'hidden',
                transition: dragging ? 'none' : `transform ${ease}, border-color 260ms ease`,
              }}
            >
              {/* 카드 안은 상태줄·홈 표시줄 여백이 필요 없다 */}
              <div style={{ width: th ? full.w - 6 : full.w, height: th ? full.h - 3 : full.h - TIER_GAP, display: 'flex', flexDirection: 'column', ...({ '--safe-top': '0px', '--safe-bot': '12px' } as CSSProperties) }}>
                {card.render(cardGo)}
              </div>
            </section>
          </>
        )
      })()}
      {/* 훈련 시작: 누른 버튼에서 종목 색이 화면 전체로 번지고, 글씨가 아래로 빠진 뒤 기록 중 화면으로 */}
      {wipe && (
        <>
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 30, background: wipe.color, clipPath: wipe.ph === 0 ? `inset(${wipe.r.y}px calc(100% - ${wipe.r.x + wipe.r.w}px) calc(100% - ${wipe.r.y + wipe.r.h}px) ${wipe.r.x}px round 14px)` : 'inset(0px 0px 0px 0px round 0px)', transition: 'clip-path 420ms cubic-bezier(0.4,0,0.2,1)' }} />
          <div aria-live="polite" style={{ position: 'absolute', zIndex: 31, left: wipe.r.x, top: wipe.r.y, width: wipe.r.w, height: wipe.r.h, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', fontSize: 17, fontWeight: 700, transform: wipe.ph === 2 ? 'translateY(120px)' : undefined, opacity: wipe.ph === 2 ? 0 : 1, transition: 'transform 340ms cubic-bezier(0.4,0,1,1), opacity 340ms ease' }}>
            {wipe.label}
          </div>
        </>
      )}
      {day && <DaySheet date={day} go={go} back={{ name: 'home', tab }} onClose={() => setDay(null)} />}
      {tierOpen && <TierSheet lift={tierOpen === 'all' ? undefined : tierOpen} onClose={() => setTierOpen(false)} />}
    </div>
  )
}

/** 카드에 보일 이번 훈련 (테스트 날이면 null) */
/** 계획 경고창 값: 그 종목 오늘 처방을 세트 종류마다 한 줄씩 (예: 탑세트 95kg × 5 / 백오프 80kg × 5 × 3) */
function planText(s: AppState, k: LiftKey): ReactNode {
  const prog = progOf(s)
  const p = s.lifts[k]
  if (atTest(prog, p)) return L('1RM 테스트', '1RM test')
  const u = s.settings.unit
  return (
    // 이름 칸과 무게 칸을 표처럼 맞춰서 줄마다 시작점이 같다
    <span style={{ display: 'grid', gridTemplateColumns: 'auto auto', rowGap: 2, padding: '8px 0', textAlign: 'left' }}>
      {groupSets(prog.sets(k, p, stepOf(s))).map((x, i) => (
        <Fragment key={i}>
          <span style={{ color: 'var(--sub)', fontWeight: 600, paddingRight: x.type !== 'N' ? 8 : 0 }}>{x.type !== 'N' ? typeName(x.type) : ''}</span>
          <span>
            {fmt(x.weight)}
            {u} × {x.reps}
            {x.type === 'A' ? '+' : ''}
            {x.count > 1 ? ` × ${x.count}` : ''}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

export function mainText(s: AppState, k: LiftKey): string | null {
  const prog = progOf(s)
  const p = s.lifts[k]
  if (atTest(prog, p)) return null
  const m = mainSet(prog, k, p, stepOf(s))
  return m ? `${fmt(m.weight)} × ${repsText(m)}` : null
}

/** 훈련 카드 무게: 훈련으로 나온 추정 1RM (없으면 1RM). 1RM은 티어 표에 있으니까 */
export const cardEst = (s: AppState, k: LiftKey) => {
  const e = latestEst(s, k)
  return e === null ? s.lifts[k].oneRM : Math.round(e * 10) / 10
}


/** 홈 OHP 칸 글자: 처방하는 프로그램이면 이번 훈련, 아니면 자유 기록의 지난번 */
function ohpCard(s: AppState): { small: string; big: string } {
  if (hasOhp(s)) return { small: L('이번 훈련', 'Next'), big: mainText(s, 'O') ?? L('1RM 테스트', '1RM test') }
  const last = [...s.sessions].reverse().find((x) => x.lift === 'O' && x.sets.some((r) => r.type !== 'W' && r.done))
  if (!last) return { small: L('자유 기록', 'Free log'), big: L('시작하기', 'Start') }
  const b = last.sets.filter((r) => r.type !== 'W' && r.done).reduce((m, r) => (r.weight > m.weight ? r : m))
  return { small: L(`지난번 ${md(last.date)}`, `Last ${md(last.date)}`), big: `${fmt(b.weight)} × ${b.reps}` }
}

/** 홈 반쪽 칸 (OHP · ETC): 이름 | 작은 글씨 / 큰 글씨 */
function HalfCard({ bg, fg, name, small, big, height, label, arrow, onClick }: { bg: string; fg: string; name: string; small: string; big: ReactNode; height: number; label: string; arrow?: boolean; onClick: () => void }) {
  return (
    <button className="half" aria-label={label} onClick={onClick} style={{ minHeight: height, borderRadius: 16, background: bg, color: fg, padding: HALF_PAD, display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', minWidth: 0 }}>
      <HalfFace name={name} small={small} big={big} fg={fg} arrow={arrow} />
    </button>
  )
}
const HALF_PAD = '8px 12px 8px 14px'

function HalfFace({ name, small, big, fg, arrow }: { name: string; small: string; big: ReactNode; fg: string; arrow?: boolean }) {
  return (
    <>
      <span className="half-name" style={{ fontSize: 20, fontWeight: 700, letterSpacing: -0.5, flexShrink: 0 }}>{name}</span>
      <span className="half-div" aria-hidden="true" style={{ width: 1, height: 30, background: 'currentColor', opacity: 0.3, flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={{ fontSize: 11, fontWeight: 600, opacity: 0.85, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{small}</span>
        <span className="num" style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: fg }}>
          {big}
        </span>
      </span>
      {arrow && (
        <svg className="half-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ opacity: 0.8, flexShrink: 0 }}>
          <path d="M9 6l6 6-6 6" />
        </svg>
      )}
    </>
  )
}

export function CardFace({ k, est, live, main }: { k: LiftKey; est: number; live: boolean; main: string | null }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 28, fontWeight: 700 }}>{k}</span>
        <span className="num" style={{ fontSize: 15, fontWeight: 700 }}>
          {fmt(est)}
        </span>
      </div>
      <span style={{ height: 1, background: 'currentColor', opacity: 0.35 }} />
      <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.85 }}>{live ? L('기록 중', 'In progress') : L('이번 훈련', 'Next')}</span>
      {main === null ? (
        <span style={{ fontSize: 17, fontWeight: 700 }}>{L('1RM 테스트', '1RM test')}</span>
      ) : (
        <span className="num" style={{ fontSize: 17, fontWeight: 700 }}>
          {main}
        </span>
      )}
    </>
  )
}
