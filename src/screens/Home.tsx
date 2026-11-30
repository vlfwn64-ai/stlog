import { L, dayTitle, monthTitle, setsLabel, weekHead } from '../i18n'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Big3, LiftKey } from '../logic/program'
import { atTest, mainSet, repsText, sessionTag } from '../logic/programs'
import type { AppState } from '../store'
import { hasOhp, progOf, step as stepOf, today, useApp } from '../store'
import { CARD_ORDER, ETC_TH, TH, fmt, md, rpeText } from '../theme'
import { Elapsed } from './Etc'
import { HomeChart, PillToggle, RangeTabs, ts } from '../ui'
import type { Range } from '../ui'
import type { Pt } from '../ui'
import { PREVIEW } from '../config'
import type { Go, Tab } from '../App'
import { GrowthTiers, HomeTierBig, TierSheet } from './Tier'
import DaySheet from './DaySheet'
import Menu from './Menu'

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
  ;(s.etcLogs ?? []).forEach((x) => add(x.date, 'E'))
  const key = (d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const todayKey = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`
  return (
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
        <h2 className="num" style={{ fontSize: 18, fontWeight: 800 }}>
          {monthTitle(y, m)}
        </h2>
        <div style={{ display: 'flex' }}>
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
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                fontWeight: k === todayKey || lifts.length ? 800 : 500,
                background: bg,
                color: fg,
                boxShadow: k === todayKey && !lifts.length ? 'inset 0 0 0 2px var(--ink)' : undefined,
              }}
            >
              {i + 1}
            </span>
          )
        })}
      </div>
    </section>
  )
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

const EASE = 'cubic-bezier(0.2,0.8,0.2,1)'

const TABS: { k: Tab; ko: string; en: string; icon: string }[] = [
  { k: 'grow', ko: '성장', en: 'Progress', icon: 'M4 19h16M6 15l4-4 3 3 5-6M15 8h3v3' },
  { k: 'home', ko: '홈', en: 'Home', icon: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z' },
  { k: 'rec', ko: '기록', en: 'Log', icon: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M9 3v4M15 3v4' },
  { k: 'menu', ko: '메뉴', en: 'Menu', icon: 'M4 7h16M4 12h16M4 17h16' },
]

/** 미리보기 빌드 표시 */
export function PreviewTag() {
  return <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: '#FFF3D6', color: '#8A5F00', fontSize: 11, fontWeight: 800, lineHeight: '20px', alignSelf: 'center' }}>{L('미리보기', 'Preview')}</span>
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

export default function Home({ go, tab: tab0 }: { go: Go; tab?: Tab }) {
  const s = useApp()
  const [tab, setTabRaw] = useState<Tab>(tab0 ?? 'home')
  const [slide, setSlide] = useState<'fromRight' | 'fromLeft' | null>(null)
  const [tierOpen, setTierOpen] = useState<false | 'all' | Big3>(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const setTab = (t: Tab) => {
    if (t === tab) return
    const order = TABS.map((x) => x.k)
    setSlide(order.indexOf(t) > order.indexOf(tab) ? 'fromRight' : 'fromLeft')
    setTabRaw(t)
  }
  /** 왼쪽으로 밀면 오른쪽 탭, 오른쪽으로 밀면 왼쪽 탭 */
  const shiftTab = (n: number) => {
    const order = TABS.map((x) => x.k)
    const i = order.indexOf(tab) + n
    if (i >= 0 && i < order.length) setTab(order[i])
  }
  const [mode, setMode] = useState<'est' | 'act'>('est')
  const [range, setRange] = useState<Range>('3m')
  const [day, setDay] = useState<string | null>(null)
  /** 기록 탭 달력이 보고 있는 달 (이번 달에서 몇 달 떨어졌나) */
  const [calOff, setCalOff] = useState(0)
  const [anim, setAnim] = useState<null | { lift: LiftKey; from: Box[]; to: Box[]; phase: 0 | 1 }>(null)
  const root = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLButtonElement | null)[]>([])
  const u = s.settings.unit
  const lastEtc = (s.etcLogs ?? [])[(s.etcLogs ?? []).length - 1]
  const ohp = ohpCard(s)
  const toggle = () => setMode(mode === 'est' ? 'act' : 'est')
  const series = (['S', 'B', 'D'] as LiftKey[]).map((k) => ({ lift: k, pts: liftPoints(s, k, mode).map((p) => ({ t: p.x, y: p.y })) }))
  const val = (k: LiftKey) => (mode === 'est' ? (latestEst(s, k) ?? s.lifts[k].oneRM) : s.lifts[k].oneRM)
  const sum = CARD_ORDER.reduce((a, k) => a + val(k), 0)
  /** 기록 탭 목록: 달력에 보이는 달의 세션과 1RM 테스트, 최근 것부터 */
  const cal = monthAt(calOff)
  const calKey = `${cal.y}-${String(cal.m + 1).padStart(2, '0')}`
  const history = [
    ...s.sessions.map((x) => ({ id: x.id, date: x.date, lift: x.lift as LiftKey | 'E', tag: sessionTag(x), text: sessionLine(x, u) })),
    ...(s.etcLogs ?? []).map((x) => ({ id: x.id, date: x.date, lift: 'E' as const, tag: L(`${x.items.length}종목`, `${x.items.length} exercises`), text: x.items.map((it) => L(it.ex.ko, it.ex.en)).join(' · ') })),
    ...s.tests.map((x) => ({ id: x.id, date: x.date, lift: x.lift, tag: L('1RM 테스트', '1RM test'), text: `${x.attempts.map((a) => `${fmt(a.weight)} ${a.ok ? '✓' : '✗'}`).join(' · ')}` })),
  ]
    .filter((x) => x.date.startsWith(calKey))
    .sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0))

  /** 카드를 누르면 세 카드가 작아지며 위로 올라가 종목 탭이 된다 (목업 HomeFlow) */
  const open = (k: LiftKey) => {
    if (anim) return
    if (s.active?.lift === k) return go({ name: 'workout' })
    const el = root.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return go({ name: 'lift', lift: k })
    const r0 = el.getBoundingClientRect()
    const safeTop = parseFloat(getComputedStyle(el).paddingTop) || 0
    const from = cards.current.map((c) => {
      const r = c!.getBoundingClientRect()
      return { x: r.left - r0.left, y: r.top - r0.top, w: r.width, h: r.height }
    })
    // 종목 화면 탭 위치: 헤더 왼쪽 8 + 뒤로 44 + 4, 오른쪽 12, 탭 사이 4
    const navX = 56
    const navW = r0.width - navX - 12
    const tw = (navW - 12) / 4
    const to = [0, 1, 2].map((i) => ({ x: navX + i * (tw + 4), y: safeTop + 12, w: tw, h: 44 }))
    setAnim({ lift: k, from, to, phase: 0 })
    requestAnimationFrame(() => requestAnimationFrame(() => setAnim((a) => a && { ...a, phase: 1 })))
    setTimeout(() => go({ name: 'lift', lift: k, from: 'home' }), 470)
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
  const moving = anim?.phase === 1
  const fade: CSSProperties = { opacity: moving ? 0 : 1, transform: moving ? 'translateY(40px)' : undefined, transition: `opacity 220ms ease, transform 380ms ${EASE}` }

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
          if (!st0 || anim) return
          const t = e.changedTouches[0]
          const dx = t.clientX - st0.x
          const dy = t.clientY - st0.y
          if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
          shiftTab(dx < 0 ? 1 : -1)
        }}
        style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16, padding: '12px 20px 20px', overflowY: tab === 'home' && fit < 4 ? 'hidden' : undefined, animation: slide ? `${slide} 260ms cubic-bezier(0.2,0.8,0.2,1) both` : undefined }}
      >
        {tab === 'grow' && (
          <>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: 17, fontWeight: 700, display: 'flex', alignItems: 'baseline', gap: 8 }}>
              {L('3대 기록', 'Big 3')}
              <span className="num" style={{ fontSize: 13, fontWeight: 500, color: 'var(--mute)' }}>
                {L('합계', 'Total')} {fmt(sum)}
                {u}
              </span>
            </h2>
            <PillToggle value={mode === 'est' ? 0 : 1} onToggle={toggle} a={L('추정', 'Est.')} b={L('실제', 'Actual')} label={L('그래프 기준 바꾸기', 'Switch chart')} />
          </div>
          <button type="button" onClick={toggle} aria-label={L('눌러서 추정과 실제 전환', 'Tap to switch estimated and actual')} style={{ display: 'block', width: '100%' }}>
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
            <div style={{ ...fade, flex: '1 0 auto', display: 'flex', flexDirection: 'column' }}>
              <HomeTierBig s={s} go={go} fit={fit} grow />
            </div>
        <section style={fade}>
          <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12, display: 'flex', alignItems: 'baseline', gap: 8 }}>
            {L('훈련 기록하기', 'Log a workout')}
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--mute)' }}>{dayTitle(today())}</span>
            {PREVIEW && <PreviewTag />}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {CARD_ORDER.map((k, i) => (
              <button
                key={k}
                ref={(el) => {
                  cards.current[i] = el
                }}
                onClick={() => open(k)}
                style={{ borderRadius: 16, background: TH[k].acc, color: TH[k].on, padding: 14, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8, minHeight: fit >= 2 ? 118 : 140, visibility: anim ? 'hidden' : undefined }}
              >
                <CardFace k={k} est={cardEst(s, k)} live={s.active?.lift === k} main={mainText(s, k)} />
              </button>
            ))}
          </div>
          {/* OHP는 늘 있다: 왼쪽 OHP · 오른쪽 ETC (목업 9번 줄) */}
          <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, visibility: anim ? 'hidden' : undefined }}>
            <HalfCard
              bg={TH.O.acc}
              fg={TH.O.on}
              name="OHP"
              small={s.active?.lift === 'O' ? L('기록 중', 'In progress') : ohp.small}
              big={ohp.big}
              height={fit >= 2 ? 56 : 64}
              label={L('OHP 훈련', 'OHP workout')}
              onClick={() => go({ name: 'lift', lift: 'O', from: 'home' })}
            />
            <HalfCard
              bg={ETC_TH.acc}
              fg={ETC_TH.on}
              name="ETC"
              small={s.etcActive ? L('진행 중', 'Live') : lastEtc ? L(`지난번 ${md(lastEtc.date)}`, `Last ${md(lastEtc.date)}`) : L('자유 훈련', 'Free training')}
              big={s.etcActive ? <Elapsed start={s.etcActive.start} size={15} /> : lastEtc ? L(`${lastEtc.items.length}종목`, `${lastEtc.items.length} exercises`) : L('시작하기', 'Start')}
              height={fit >= 2 ? 56 : 64}
              label={L('자유 훈련', 'Free training')}
              arrow
              onClick={() => go(s.etcActive ? { name: 'etcLobby' } : { name: 'etc', from: 'right' })}
            />
          </div>
        </section>
          </>
        )}
        {tab === 'rec' && (
          <>
            <Calendar s={s} onPick={setDay} off={calOff} setOff={setCalOff} />
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800 }}>{L(`${cal.m + 1}월 기록`, `${monthTitle(cal.y, cal.m)}`)}</h2>
              {history.length === 0 && <p style={{ fontSize: 14, color: 'var(--mute)', padding: '8px 4px' }}>{L('이 달에는 기록이 없어요.', 'Nothing logged this month.')}</p>}
              {history.map((h) => (
                <button key={h.id} onClick={() => setDay(h.date)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 14, background: 'var(--fill2)', textAlign: 'left' }}>
                  <span className="num" style={{ width: 40, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <span style={{ fontSize: 15, fontWeight: 800 }}>{L(`${+h.date.slice(8, 10)}일`, `${+h.date.slice(8, 10)}`)}</span>
                    <span style={{ fontSize: 11, color: 'var(--mute)' }}>{weekHead()[new Date(h.date + 'T12:00:00').getDay()]}</span>
                  </span>
                  <span style={{ width: 28, height: 28, flexShrink: 0, borderRadius: 8, background: col(h.lift).acc, color: col(h.lift).on, fontSize: h.lift === 'E' ? 10 : 14, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{h.lift === 'E' ? 'ETC' : h.lift}</span>
                  <span style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>
                      {col(h.lift).name}{' '}
                      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--mute)' }}>{h.tag}</span>
                    </span>
                    <span className="num" style={{ fontSize: 13, color: 'var(--sub)' }}>
                      {h.text}
                    </span>
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8B95A1" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </button>
              ))}
            </section>
          </>
        )}
      </main>

      )}
      <nav aria-label={L('탭', 'Tabs')} style={{ display: 'grid', gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))`, borderTop: '1px solid var(--line)', background: 'var(--bg)', padding: '6px 8px var(--safe-bot)', opacity: moving ? 0 : 1, transition: 'opacity 220ms ease' }}>
        {TABS.map((t) => {
          const on = t.k === tab
          return (
            <button key={t.k} aria-current={on ? 'page' : undefined} onClick={() => setTab(t.k)} style={{ height: 50, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, color: on ? 'var(--ink)' : 'var(--faint)' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={on ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={t.icon} />
              </svg>
              <span style={{ fontSize: 11, fontWeight: on ? 700 : 500 }}>{L(t.ko, t.en)}</span>
            </button>
          )
        })}
      </nav>

      {anim &&
        CARD_ORDER.map((k, i) => {
          const b = moving ? anim.to[i] : anim.from[i]
          const on = anim.lift === k
          const t = `460ms ${EASE}`
          return (
            <div
              key={k}
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: b.x,
                top: b.y,
                width: b.w,
                height: b.h,
                borderRadius: moving ? 0 : 16,
                background: moving ? 'transparent' : TH[k].acc,
                color: TH[k].on,
                overflow: 'hidden',
                zIndex: 5,
                transition: `left ${t}, top ${t}, width ${t}, height ${t}, border-radius 460ms ease, background-color 300ms ease`,
              }}
            >
              <div style={{ position: 'absolute', inset: 0, padding: 14, display: 'flex', flexDirection: 'column', gap: 10, opacity: moving ? 0 : 1, transition: 'opacity 180ms ease' }}>
                <CardFace k={k} est={cardEst(s, k)} live={false} main={mainText(s, k)} />
              </div>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 8, opacity: moving ? 1 : 0, transition: `opacity 260ms ease ${moving ? 200 : 0}ms` }}>
                <span style={{ fontSize: 16, fontWeight: on ? 700 : 500, color: on ? TH[k].text : 'var(--sub)' }}>{TH[k].tab}</span>
                <span style={{ width: on ? '100%' : '60%', height: 3, borderRadius: 2, background: TH[k].acc }} />
              </div>
            </div>
          )
        })}
      {day && <DaySheet date={day} go={go} back={{ name: 'home', tab }} onClose={() => setDay(null)} />}
      {tierOpen && <TierSheet lift={tierOpen === 'all' ? undefined : tierOpen} onClose={() => setTierOpen(false)} />}
      {anim && <div style={{ position: 'absolute', left: 0, right: 0, top: anim.to[0].y + 44, height: 1, background: 'var(--fill)', opacity: moving ? 1 : 0, transition: 'opacity 250ms ease' }} />}
    </div>
  )
}

/** 카드에 보일 이번 훈련 (테스트 날이면 null) */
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
    <button className="half" aria-label={label} onClick={onClick} style={{ minHeight: height, borderRadius: 16, background: bg, color: fg, padding: '8px 12px 8px 14px', display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', minWidth: 0 }}>
      <span className="half-name" style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.5, flexShrink: 0 }}>{name}</span>
      <span className="half-div" aria-hidden="true" style={{ width: 1, height: 30, background: 'currentColor', opacity: 0.3, flexShrink: 0 }} />
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={{ fontSize: 11, fontWeight: 600, opacity: 0.85, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{small}</span>
        <span className="num" style={{ fontSize: 15, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: fg }}>
          {big}
        </span>
      </span>
      {arrow && (
        <svg className="half-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ opacity: 0.8, flexShrink: 0 }}>
          <path d="M9 6l6 6-6 6" />
        </svg>
      )}
    </button>
  )
}

export function CardFace({ k, est, live, main }: { k: LiftKey; est: number; live: boolean; main: string | null }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 28, fontWeight: 900 }}>{k}</span>
        <span className="num" style={{ fontSize: 15, fontWeight: 700 }}>
          {fmt(est)}
        </span>
      </div>
      <span style={{ height: 1, background: 'currentColor', opacity: 0.35 }} />
      <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.85 }}>{live ? L('기록 중', 'In progress') : L('이번 훈련', 'Next')}</span>
      {main === null ? (
        <span style={{ fontSize: 17, fontWeight: 800 }}>{L('1RM 테스트', '1RM test')}</span>
      ) : (
        <span className="num" style={{ fontSize: 17, fontWeight: 800 }}>
          {main}
        </span>
      )}
    </>
  )
}
