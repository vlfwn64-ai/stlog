// 티어 화면 조각: 배지, 홈·성장 탭 카드, 종목별 티어, 내 티어 시트, 승급 화면, 공유 이미지
import { useEffect, useId, useState } from 'react'
import { BellButton, NoticeNotch, useUnread } from './Notices'
import type React from 'react'
import { L, isEn } from '../i18n'
import type { Big3 } from '../logic/program'
import type { Tier, TierInfo } from '../logic/tiers'
import { PEARL, PEARL_LINE, TIERS, asMiracle, dots, tierInfo, tierTable } from '../logic/tiers'
import { cloudMiracle } from '../cloud'
import type { AppState } from '../store'
import { today, useApp } from '../store'
import { CARD_ORDER, ETC_TH, TH, fmt } from '../theme'
import { Sheet } from '../ui'
import { Dial } from '../dial'
import { logWeight } from '../actions'
import { CardFace, cardEst, mainText } from './Home'
import type { Go } from '../App'

const HEX = 'M24 3 L43 14 L43 34 L24 45 L5 34 L5 14 Z'
const HEX_IN = 'M24 12 L35 18.5 L35 29.5 L24 36 L13 29.5 L13 18.5 Z'
/** 배지 모양: 3대는 육각형, 벤치 역삼각형, 데드 오각형(뒤집힌), 스쿼트 마름모(45도 돌린 정사각형) */
const SHAPES: Record<'all' | Big3, [string, string]> = {
  all: [HEX, HEX_IN],
  B: ['M4 7 L44 7 L24 43 Z', 'M14 13 L34 13 L24 31 Z'],
  D: ['M24 46 L4.03 31.49 L11.66 8.01 L36.34 8.01 L43.97 31.49 Z', 'M24 36.55 L13.02 28.57 L17.21 15.66 L30.79 15.66 L34.98 28.57 Z'],
  S: ['M24 3 L45 24 L24 45 L3 24 Z', 'M24 13.08 L34.92 24 L24 34.92 L13.08 24 Z'],
}

/** 티어 배지 (안쪽 선은 'white'라 다크 모드 색 바꾸기에 안 걸림) */
export function Badge({ tier, size, inner = true, lift }: { tier: Tier; size: number; inner?: boolean; lift?: Big3 }) {
  const [out, inn] = SHAPES[lift ?? 'all']
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
      {tier.i === 9 && <Pearl id={`${id}rb`} />}
      <path d={out} fill={tier.i === 9 ? `url(#${id}rb)` : tier.color} stroke={tier.i === 8 ? GOLD : tier.i === 9 ? PEARL_LINE : 'none'} strokeWidth={tier.i === 8 ? 2 : tier.i === 9 ? 1.4 : 0} strokeLinejoin="round" />
      {/* 엘리트는 바탕이 var(--ink)라 다크에서 밝다: 안쪽 띠를 바탕색(다크면 검정)으로. 미라클은 흰 배지라 진주색 띠 */}
      {inner && <path d={inn} fill="none" stroke={tier.i === 6 ? 'var(--bg)' : tier.i === 8 ? GOLD : tier.i === 9 ? PEARL_LINE : 'white'} strokeWidth="2.5" strokeOpacity={tier.i === 6 || tier.i === 9 ? 1 : 0.75} strokeLinejoin="round" />}
    </svg>
  )
}

/** 미라클 배지 우윳빛 그라데이션 */
function Pearl({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        {PEARL.map((c, k) => (
          <stop key={c} offset={`${(k / (PEARL.length - 1)) * 100}%`} stopColor={c} />
        ))}
      </linearGradient>
    </defs>
  )
}
const PEARL_CSS = `linear-gradient(90deg, ${PEARL.join(', ')})`

/** 종목 티어 */
export function liftTier(s: AppState, lift: Big3, rm = s.lifts[lift].oneRM): TierInfo | null {
  const b = s.settings.body
  if (!b) return null
  return tierInfo(rm, b.weight, b.sex, s.settings.unit, lift)
}

/** 레전드 금테 */
const GOLD = '#FFD45C'

/**
 * 티어 화면·승급 화면의 큰 배지.
 * 엘리트 이상은 화면이 열릴 때 빛줄기가 한 번 지나가고, 레전드는 그라데이션 + 금테.
 */
function BigBadge({ i, out, inn, fill, style, shine = true }: { i: number; out: string; inn: string; fill: string; style?: React.CSSProperties; shine?: boolean }) {
  const id = useId().replace(/:/g, '')
  const line = i === 8 ? GOLD : i === 9 ? PEARL_LINE : 'white'
  return (
    <svg width="148" height="148" viewBox="0 0 48 48" aria-hidden="true" style={{ overflow: 'visible', ...style }}>
      <defs>
        <linearGradient id={`${id}lg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
        <linearGradient id={`${id}sh`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="white" stopOpacity="0" />
          <stop offset="50%" stopColor="white" stopOpacity="0.85" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}cl`}>
          <path d={out} />
        </clipPath>
      </defs>
      {i === 9 && <Pearl id={`${id}rb`} />}
      <path d={out} fill={i === 9 ? `url(#${id}rb)` : i === 8 ? `url(#${id}lg)` : fill} stroke={line} strokeWidth="1.6" strokeLinejoin="round" style={{ transition: 'fill 500ms ease 150ms' }} />
      <path d={inn} fill="none" stroke={line} strokeWidth="2.2" strokeOpacity="0.85" strokeLinejoin="round" />
      {shine && i >= 6 && (
        <g clipPath={`url(#${id}cl)`}>
          <rect key={i} className="tier-shine" x="-16" y="-10" width="12" height="68" fill={`url(#${id}sh)`} />
        </g>
      )}
    </svg>
  )
}

/** 티어별 대략 상위 % (추정치, 티어가 시작하는 무게 기준) */
const TOP = [100, 75, 50, 30, 15, 5, 1, 0.3, 0.1]
const topText = (i: number) => (i === 0 ? '' : L(`상위 ${TOP[i]}%`, `Top ${TOP[i]}%`))

/**
 * 내 상위 %: 티어 안에서도 다음 티어에 가까울수록 작아진다.
 * 티어 시작 %와 다음 티어 %를 로그 눈금으로 잇는다. 레전드는 DOTS 500→600에서 0.1%→0.05%.
 */
export function myTop(t: TierInfo) {
  const i = t.tier.i
  const a = TOP[i]
  const b = i < TOP.length - 1 ? TOP[i + 1] : 0.05
  const p = i < TOP.length - 1 ? t.progress : Math.min(1, Math.max(0, (t.score - t.tier.min) / 100))
  const v = Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * Math.min(1, Math.max(0, p)))
  return v >= 10 ? Math.round(v) : v >= 1 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100
}
/** 미라클이어도 상위 %는 무게로 낸 원래 티어 기준 */
const myTopText = (t: TierInfo) => {
  const v = myTop(t.base ?? t)
  return L(`상위 ${v}%`, `Top ${v}%`)
}

/** 체중 대비 몇 배 */
const ratioText = (w: number, bw: number, d = 2) => L(`체중의 ${(w / bw).toFixed(d)}배`, `${(w / bw).toFixed(d)}× BW`)

export type Gain = { lift: Big3; d: number }
/** 최근 2주 안 1RM 테스트로 오른 무게 (공유 카드에 표시) */
export function recentGain(s: AppState, lift?: Big3): Gain | undefined {
  const lim = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10)
  // OHP 테스트는 3대 공유 카드에 안 넣는다
  const t = [...s.tests].reverse().find((x) => x.lift !== 'O' && x.date >= lim && x.newRM > x.prevRM && (!lift || x.lift === lift))
  return t && t.lift !== 'O' ? { lift: t.lift, d: +(t.newRM - t.prevRM).toFixed(2) } : undefined
}

/** 티어가 오를 때 쓰는 밝은 종목 색 (짙은 배경 위) */
const BRIGHT: Record<Big3, string> = { S: '#5BE39E', B: '#FF8A94', D: '#FFD45C' }

/** 미라클을 받았고 설정에서 켜 둔 상태 */
export const miracleOn = (s: AppState) => cloudMiracle() && s.settings.miracle !== false

const total = (s: AppState) => CARD_ORDER.reduce((a, k) => a + s.lifts[k].oneRM, 0)

/** 3대 티어 (내 정보가 없으면 null) */
export function overallTier(s: AppState): TierInfo | null {
  const b = s.settings.body
  if (!b) return null
  const t = tierInfo(total(s), b.weight, b.sex, s.settings.unit)
  // 관리자가 준 미라클이면 3대 티어만 미라클 (설정에서 끄면 원래 티어)
  return miracleOn(s) ? asMiracle(t) : t
}

/** 1RM이 바뀌었을 때 3대 티어 (승급 확인용) */
export function tierWith(s: AppState, lift: Big3, rm: number): TierInfo | null {
  const b = s.settings.body
  if (!b) return null
  const t = total(s) - s.lifts[lift].oneRM + rm
  const info = tierInfo(t, b.weight, b.sex, s.settings.unit)
  return miracleOn(s) ? asMiracle(info) : info
}

const nextText = (t: TierInfo, u: string) => (t.tier.i === 9 ? L('관리자 티어', 'Admin tier') : t.next ? L(`${t.next.name()}까지 +${fmt(t.need)}${u}`, `+${fmt(t.need)}${u} to ${t.next.name()}`) : L('최고 티어', 'Top tier'))

function Bar({ t, h = 6 }: { t: TierInfo; h?: number }) {
  return (
    <span style={{ height: h, borderRadius: h / 2, background: 'var(--line)', overflow: 'hidden', display: 'block' }}>
      <span style={{ display: 'block', width: `${Math.round(t.progress * 100)}%`, height: '100%', borderRadius: h / 2, background: t.tier.i === 9 ? PEARL_CSS : t.tier.color, boxShadow: t.tier.i === 9 ? `inset 0 0 0 1px ${PEARL_LINE}` : undefined }} />
    </span>
  )
}

/** 내 정보가 없을 때 */
function NeedBody({ go }: { go: Go }) {
  return (
    <button onClick={() => go({ name: 'menu' })} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 16, background: 'var(--fill2)', textAlign: 'left' }}>
      <Badge tier={TIERS[0]} size={36} inner={false} />
      <span style={{ flex: 1, fontSize: 14, lineHeight: 1.5, color: 'var(--sub)' }}>{L('설정 › 내 정보에 성별·몸무게를 넣으면 티어가 나와요.', 'Add your sex and weight in Settings › About me to see your tier.')}</span>
      <Chevron />
    </button>
  )
}

const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8B95A1" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 6l6 6-6 6" />
  </svg>
)

/** 홈 탭 티어 카드 (작게) */
export function TierCard({ s, go, onOpen, flat }: { s: AppState; go: Go; onOpen: () => void; flat?: boolean }) {
  const t = overallTier(s)
  if (!t) return <NeedBody go={go} />
  const u = s.settings.unit
  return (
    <button onClick={onOpen} aria-label={`${L('내 티어', 'My tier')} ${t.tier.name()}, ${nextText(t, u)}`} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 14, padding: flat ? '16px 0' : '16px 14px 16px 16px', borderRadius: 18, background: flat ? 'transparent' : 'var(--fill2)', textAlign: 'left' }}>
      <Badge tier={t.tier} size={56} />
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
        <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: t.tier.text }}>{L('3대 티어', 'Big 3 tier')}</span>
          <span className="num" style={{ fontSize: 12, fontWeight: 600, color: 'var(--mute)' }}>
            DOTS {Math.round(t.score)}
          </span>
        </span>
        <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.4, whiteSpace: 'nowrap' }}>{t.tier.name()}</span>
          <span className="num" style={{ fontSize: 14, fontWeight: 700, color: t.tier.text, whiteSpace: 'nowrap' }}>
            {nextText(t, u)}
          </span>
        </span>
        <Bar t={t} />
      </span>
      <Chevron />
    </button>
  )
}

/** 종목 모양 (흰 바탕 + 안쪽 선): 색칠한 칸 안에 쓴다 */
function LiftMark({ lift, size, line }: { lift: Big3; size: number; line: string }) {
  const [out, inn] = SHAPES[lift]
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      {/* 'white'로 써야 다크 모드 색 바꾸기에 안 걸림 */}
      <path d={out} fill="white" />
      <path d={inn} fill="none" stroke={line} strokeWidth="2.5" strokeOpacity="0.75" />
    </svg>
  )
}

/** 홈: 큰 티어 카드 (목업 D안). 3대 티어 크게 + 종목 칸은 각 티어 색. 누르면 그 티어 화면 */
/** grow: 홈에서 남는 높이를 채운다 (가운데 배지 영역이 늘어남) */
export function HomeTierBig({ s, go, fit = 0, grow }: { s: AppState; go: Go; fit?: number; grow?: boolean }) {
  const t = overallTier(s)
  const unread = useUnread()
  const b = s.settings.body
  if (!t || !b)
    return (
      <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
        <NeedBody go={go} />
        <BellButton go={go} unread={unread} style={{ width: 56 }} />
      </div>
    )
  const u = s.settings.unit
  const sum = total(s)
  // 홈은 스크롤이 잠겨 있어서, 홈이 넘치면(fit) 카드를 줄여 한 화면에 맞춘다
  const short = fit >= 1
  const tiny = fit >= 2
  /** 홈에서 높이를 채울 때(grow) 글씨·배지·종목 칸을 키운다 */
  const big = !!grow
  return (
    <div style={{ position: 'relative', width: '100%', flex: grow ? 1 : undefined, display: 'flex', flexDirection: 'column', gap: short ? 8 : 12, padding: short ? 14 : 16, borderRadius: 22, background: 'var(--fill2)' }}>
      {/* 오른쪽 위 귀퉁이를 파낸 자리에 알림 */}
      <NoticeNotch go={go} />
      <button onClick={() => go({ name: 'tierview' })} aria-label={`${L('3대 티어', 'Big 3 tier')} ${t.tier.name()}, ${nextText(t, u)}`} style={{ flex: grow ? 2 : undefined, display: 'flex', flexDirection: 'column', gap: short ? 8 : 12, textAlign: 'left' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, paddingRight: 76 }}>
          <span style={{ fontSize: big ? 18 : 13, fontWeight: 800, color: t.tier.text }}>{L('3대 티어', 'Big 3 tier')}</span>
          <span className="num" style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, color: 'var(--mute)' }}>
            DOTS {Math.round(t.score)}
            <Chevron />
          </span>
        </span>
        <span data-tier-center style={{ flex: grow ? 1 : undefined, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: -2 }}>
          <Badge tier={t.tier} size={big ? (tiny ? 60 : short ? 84 : 132) : tiny ? 52 : short ? 64 : 100} />
          <span style={{ fontSize: short ? 24 : 28, fontWeight: 900, letterSpacing: -0.6, lineHeight: 1.15 }}>{t.tier.name()}</span>
          <span className="num" style={{ fontSize: 14, fontWeight: 800, color: t.tier.text }}>
            {myTopText(t)}
          </span>
          {!short && (
            <span className="num" style={{ fontSize: 13, color: 'var(--sub)' }}>
              {L('3대', 'Total')} {fmt(sum)}
              {u} · {ratioText(sum, b.weight, 1)}
            </span>
          )}
        </span>
        {/* 다음 티어까지 막대: 홈에서는 아래 종목 칸과 조금 띄운다 */}
        <span style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: big && !short ? 10 : 0 }}>
          <span className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
            <span style={{ color: 'var(--mute)' }}>{t.tier.name()}</span>
            <span style={{ color: t.next ? t.next.text : t.tier.text }}>{nextText(t, u)}</span>
          </span>
          <Bar t={t} h={8} />
        </span>
      </button>
      {fit < 3 && (
      <span style={{ flex: grow ? 1 : undefined, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {(['B', 'D', 'S'] as Big3[]).map((k) => {
          const lt = tierInfo(s.lifts[k].oneRM, b.weight, b.sex, u, k)
          // 엘리트 색(var(--ink))은 다크에서 밝아서 칸은 늘 짙은 색
          const bg = lt.tier.i === 6 ? '#2C2C35' : lt.tier.color
          return (
            <button key={k} onClick={() => go({ name: 'tierview', lift: k })} aria-label={`${TH[k].name} ${L('티어', 'tier')} ${lt.tier.name()}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: short ? 2 : big ? 6 : 4, padding: short ? '8px 6px' : '12px 6px 10px', borderRadius: 14, background: bg }}>
              <LiftMark lift={k} size={short ? 26 : 34} line={bg} />
              <span style={{ fontSize: big && !short ? 15 : 13, fontWeight: 800, color: '#FFFFFF' }}>{lt.tier.name()}</span>
              <span className="num" style={{ fontSize: big && !short ? 13 : 12, fontWeight: 700, color: '#FFFFFF' }}>
                {k} · {fmt(s.lifts[k].oneRM)}
                {u}
              </span>
              {/* 다음 티어까지: 칸 테두리에 붙어 보이지 않게 양옆을 띄운다 */}
              <span style={{ width: '78%', height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.35)', overflow: 'hidden', display: 'block', marginTop: 4 }}>
                <span style={{ display: 'block', width: `${Math.round(lt.progress * 100)}%`, height: '100%', borderRadius: 2, background: '#FFFFFF' }} />
              </span>
            </button>
          )
        })}
      </span>
      )}
    </div>
  )
}

/** 성장 탭: 3대 티어 (크게) + 종목별 티어 */
export function GrowthTiers({ s, go, onOpen }: { s: AppState; go: Go; onOpen: (lift?: Big3) => void }) {
  const t = overallTier(s)
  const b = s.settings.body
  const [weighing, setWeighing] = useState(false)
  if (!t || !b) return <NeedBody go={go} />
  const u = s.settings.unit
  const line = <span aria-hidden="true" style={{ height: 1, background: 'var(--line)' }} />
  return (
    // 3대 티어 · 종목별 티어 · 체중을 한 묶음으로 (체중이 바뀌면 티어가 바로 다시 계산된다)
    <section style={{ borderRadius: 18, background: 'var(--fill2)', padding: '0 16px', display: 'flex', flexDirection: 'column' }}>
      <TierCard s={s} go={go} onOpen={() => onOpen()} flat />
      {line}
      <h2 style={{ fontSize: 15, fontWeight: 800, padding: '14px 0 2px' }}>{L('종목별 티어', 'Tier by lift')}</h2>
      {(['B', 'D', 'S'] as Big3[]).map((k, i) => {
        const lt = tierInfo(s.lifts[k].oneRM, b.weight, b.sex, u, k)
        return (
          <button key={k} onClick={() => onOpen(k)} aria-label={`${TH[k].name} ${lt.tier.name()}, ${nextText(lt, u)}`} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: i < 2 ? '1px solid var(--line)' : undefined, textAlign: 'left' }}>
            <span style={{ width: 36, height: 36, borderRadius: 10, background: TH[k].acc, color: TH[k].on, fontSize: 18, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{k}</span>
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0 }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: 800 }}>
                  <Badge tier={lt.tier} size={18} inner={false} lift={k} />
                  {lt.tier.name()}
                  <span className="num" style={{ fontSize: 12, fontWeight: 500, color: 'var(--mute)', whiteSpace: 'nowrap' }}>
                    1RM {fmt(s.lifts[k].oneRM)}
                    {u}
                  </span>
                </span>
                <span className="num" style={{ fontSize: 12, fontWeight: 700, color: lt.tier.text, whiteSpace: 'nowrap' }}>
                  {nextText(lt, u)}
                </span>
              </span>
              <Bar t={lt} h={5} />
            </span>
            <Chevron />
          </button>
        )
      })}
      {line}
      <WeightRow s={s} onAdd={() => setWeighing(true)} />
      {weighing && <WeightSheet s={s} onClose={() => setWeighing(false)} />}
    </section>
  )
}

/** 체중: 지금 값 · 한 달 변화 · 작은 그래프 · + 오늘 체중 */
function WeightRow({ s, onAdd }: { s: AppState; onAdd: () => void }) {
  const u = s.settings.unit
  const now = s.settings.body?.weight ?? 0
  const log = s.weightLog ?? []
  // 한 달 변화: 30일 전쯤 기록과 비교 (기록이 2개 이상일 때)
  let diff: number | null = null
  if (log.length >= 2) {
    const cut = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
    const base = [...log].reverse().find((e) => e.date <= cut) ?? log[0]
    diff = Math.round((now - base.w) * 10) / 10
  }
  // 추세 그래프: 기록이 하나뿐이어도 점으로 보여 준다 (아직 기록이 없으면 지금 체중 한 점)
  const pts = log.length ? log.slice(-12) : [{ date: today(), w: now }]
  const W = 300
  const H = 64
  const lo = Math.min(...pts.map((p) => p.w)) - 0.5
  const hi = Math.max(...pts.map((p) => p.w)) + 0.5
  const xs = pts.map((_, i) => (pts.length === 1 ? W / 2 : 8 + (i * (W - 16)) / (pts.length - 1)))
  const ys = pts.map((p) => 8 + (H - 16) * (1 - (p.w - lo) / Math.max(0.1, hi - lo)))
  const md2 = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 0 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 15, fontWeight: 800 }}>{L('체중', 'Body weight')}</span>
          <span className="num" style={{ fontSize: 22, fontWeight: 800 }}>
            {fmt(now)}
            {u}
            {diff !== null && diff !== 0 && (
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink2)', marginLeft: 8 }}>
                {L('한 달', '1 mo')} {diff > 0 ? '+' : '−'}
                {fmt(Math.abs(diff))}
                {u}
              </span>
            )}
          </span>
        </span>
        <button onClick={onAdd} style={{ height: 36, padding: '0 12px', borderRadius: 10, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 14, fontWeight: 800, flexShrink: 0 }}>
          {L('+ 오늘 체중', '+ Today')}
        </button>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" role="img" aria-label={L('체중 추세 그래프', 'Body weight trend')}>
        {[8, H / 2, H - 8].map((y) => (
          <line key={y} x1="0" x2={W} y1={y} y2={y} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
        {pts.length > 1 && <path d={xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ')} fill="none" stroke="var(--ink2)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
        {xs.map((x, i) => (
          <circle key={i} cx={x} cy={ys[i]} r={i === xs.length - 1 ? 4.5 : 3} fill={i === xs.length - 1 ? 'var(--ink)' : 'var(--surface)'} stroke="var(--ink)" strokeWidth="1.5" />
        ))}
      </svg>
      <div className="num" style={{ display: 'flex', justifyContent: pts.length > 1 ? 'space-between' : 'center', fontSize: 11, color: 'var(--mute)', marginTop: -4 }}>
        <span>{md2(pts[0].date)}</span>
        {pts.length > 1 && <span>{md2(pts[pts.length - 1].date)}</span>}
      </div>
    </div>
  )
}

function WeightSheet({ s, onClose }: { s: AppState; onClose: () => void }) {
  const u = s.settings.unit
  const [w, setW] = useState(s.settings.body?.weight ?? (u === 'kg' ? 75 : 165))
  return (
    <Sheet onClose={onClose} title={L('오늘 체중', 'Today’s weight')} gap={20}>
      <div style={{ width: 160, alignSelf: 'center' }}>
        <Dial name={L('체중', 'Weight')} value={w} step={0.1} min={20} unit={u} onChange={setW} />
      </div>
      <button
        onClick={() => {
          logWeight(Math.round(w * 10) / 10)
          onClose()
        }}
        style={{ height: 56, borderRadius: 14, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 17, fontWeight: 700 }}
      >
        {L('저장', 'Save')}
      </button>
    </Sheet>
  )
}

/** 내 티어 시트: 지금 티어, 다음까지, 티어 표 (lift가 있으면 그 종목 티어) */
export function TierSheet({ onClose, lift }: { onClose: () => void; lift?: Big3 }) {
  const s = useApp()
  const t = lift ? liftTier(s, lift) : overallTier(s)
  const b = s.settings.body
  const [busy, setBusy] = useState(false)
  if (!t || !b) return null
  const u = s.settings.unit
  const cur = lift ? s.lifts[lift].oneRM : total(s)
  const table = tierTable(b.weight, b.sex, u, lift).reverse()
  return (
    <Sheet onClose={onClose}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '0 4px' }}>
        <Badge tier={t.tier} size={64} lift={lift} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: lift ? TH[lift].text : t.tier.text }}>{lift ? L(`${TH[lift].name} 티어`, `${TH[lift].name} tier`) : L('내 티어', 'My tier')}</span>
          <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>{t.tier.name()}</span>
          <span className="num" style={{ fontSize: 13, color: 'var(--sub)' }}>
            {lift ? `1RM ${fmt(cur)}${u}` : `DOTS ${Math.round(t.score)} · ${L('3대', 'Total')} ${fmt(cur)}${u}`} · {ratioText(cur, b.weight, lift ? 2 : 1)}
          </span>
        </div>
      </div>
      {t.next && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 16px', borderRadius: 14, background: 'var(--fill2)' }}>
          <div className="num" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 15, fontWeight: 800 }}>{nextText(t, u)}</span>
            <span style={{ fontSize: 12, color: 'var(--mute)' }}>
              {lift ? L(`1RM ${fmt(cur + t.need)}${u}이면 승급`, `Tier up at ${fmt(cur + t.need)}${u}`) : L(`3대 ${fmt(cur + t.need)}${u}이면 승급`, `Tier up at ${fmt(cur + t.need)}${u}`)}
            </span>
          </div>
          <Bar t={t} h={8} />
        </div>
      )}
      <ol aria-label={L('티어 표', 'Tier table')} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
        {table.map(({ tier, from }, i) => {
          const me = tier.i === t.tier.i
          return (
            <li key={tier.i} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, padding: '0 8px', borderRadius: 12, background: me ? 'var(--fill)' : 'transparent' }}>
              <Badge tier={tier} size={22} inner={false} lift={lift} />
              <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6, fontSize: 15, fontWeight: me ? 800 : 500, color: me ? tier.text : 'var(--ink2)', whiteSpace: 'nowrap' }}>
                {tier.name()}
                {me && <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: 'var(--surface)', color: 'var(--ink2)', fontSize: 11, fontWeight: 700, lineHeight: '20px' }}>{L('지금', 'You')}</span>}
              </span>
              {!lift && (
                <span className="num" style={{ width: 64, textAlign: 'right', fontSize: 12, color: 'var(--sub)', whiteSpace: 'nowrap' }}>
                  DOTS {tier.min}
                  {i === 0 ? '+' : ''}
                </span>
              )}
              <span className="num" style={{ width: lift ? 72 : 66, textAlign: 'right', fontSize: 14, fontWeight: me ? 800 : 500, whiteSpace: 'nowrap' }}>
                {from === 0 ? `~${fmt(table[i - 1]?.from ? table[i - 1].from - 1 : 0)}${u}` : `${fmt(from)}${u}~`}
              </span>
              {/* 상위 몇 % (3대·종목 모두) */}
              <span className="num" style={{ width: lift ? 62 : 56, textAlign: 'right', fontSize: 12, fontWeight: me ? 800 : 500, color: me ? tier.text : 'var(--mute)', whiteSpace: 'nowrap' }}>
                {topText(tier.i)}
              </span>
            </li>
          )
        })}
      </ol>
      <p style={{ marginTop: -4, padding: '0 4px', fontSize: 12, lineHeight: 1.6, color: 'var(--mute)' }}>
        {lift
          ? L(
              `종목별 티어는 3대 티어 기준을 종목 비율(스쿼트 36%, 벤치 24%, 데드 40%)로 나눠서 정해요. 상위 %는 대략적인 추정이에요.`,
              'Lift tiers split the Big 3 tier totals by typical share (squat 36%, bench 24%, deadlift 40%). Top % is a rough estimate.',
            )
          : L('DOTS는 체중과 성별을 보정한 파워리프팅 점수예요. 티어는 지금 1RM으로 계산해요. 상위 %는 대략적인 추정이에요.', 'DOTS is a powerlifting score adjusted for bodyweight and sex. Your tier uses your current 1RMs. Top % is a rough estimate.')}
      </p>
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          await shareCard(s, lift, recentGain(s, lift))
          setBusy(false)
        }}
        style={{ height: 52, borderRadius: 14, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
      >
        <ShareIcon color="currentColor" />
        {busy ? L('만드는 중…', 'Making…') : L('인스타 스토리에 공유', 'Share to Instagram story')}
      </button>
    </Sheet>
  )
}

const ShareIcon = ({ color }: { color: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
  </svg>
)

/**
 * 1RM 테스트 뒤 티어가 오르면 보이는 화면.
 * 종목 티어가 올랐으면 그것 먼저, 3대 티어도 올랐으면 이어서.
 */
export function TierUp({ lift, prevRM, newRM, fromLift, fromAll, then, go }: { lift: Big3; prevRM: number; newRM: number; fromLift?: number; fromAll?: number; then?: 'etc'; go: Go }) {
  const [step, setStep] = useState<'lift' | 'all'>(fromLift !== undefined ? 'lift' : 'all')
  const from = step === 'lift' ? fromLift : fromAll
  if (from === undefined) return null
  return <TierUpView key={step} step={step} lift={lift} prevRM={prevRM} newRM={newRM} from={from} more={step === 'lift' && fromAll !== undefined} onNext={() => setStep('all')} then={then} go={go} />
}

/** 승급 한 장면: 원래 티어로 시작해서 0.9초 뒤 새 티어로 바뀐다 */
function TierUpView({ step, lift, prevRM, newRM, from, more, onNext, then, go }: { step: 'lift' | 'all'; lift: Big3; prevRM: number; newRM: number; from: number; more: boolean; onNext: () => void; then?: 'etc'; go: Go }) {
  const s = useApp()
  const [ph, setPh] = useState<0 | 1>(0)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setPh(1), 900)
    return () => clearTimeout(t)
  }, [])
  const b = s.settings.body
  const t = step === 'lift' ? liftTier(s, lift) : overallTier(s)
  if (!t || !b) return null
  const u = s.settings.unit
  const d = +(newRM - prevRM).toFixed(2)
  const plus = (k: Big3) =>
    k === lift && d > 0 ? (
      <span style={{ color: BRIGHT[k], fontWeight: 800 }}>
        {' '}
        (+{fmt(d)})
      </span>
    ) : null
  const prevTotal = total(s) - newRM + prevRM
  const rows: [string, React.ReactNode][] =
    step === 'lift'
      ? [
          [`${TH[lift].name} 1RM`, <>{`${fmt(prevRM)} → ${fmt(newRM)}${u}`}{plus(lift)}</>],
          [L('체중 대비', 'vs bodyweight'), ratioText(newRM, b.weight)],
          [L('다음 티어', 'Next tier'), nextText(t, u)],
        ]
      : [
          ...(['B', 'D', 'S'] as Big3[]).map((k): [string, React.ReactNode] => [
            `${TH[k].name} 1RM`,
            <>
              {`${fmt(s.lifts[k].oneRM)}${u}`}
              {plus(k)}
            </>,
          ]),
          [
            L('3대 합계', 'Big 3 total'),
            <>
              {`${fmt(prevTotal)} → ${fmt(total(s))}${u}`}
              {plus(lift)}
            </>,
          ],
          ['DOTS', `${Math.round(dots(prevTotal, b.weight, b.sex, u))} → ${Math.round(t.score)}`],
          [L('다음 티어', 'Next tier'), nextText(t, u)],
        ]
  const shape = step === 'lift' ? lift : undefined
  const [out, inn] = SHAPES[shape ?? 'all']
  const shown = ph === 0 ? TIERS[from] : t.tier
  const fill = shown.i === 6 ? '#2C2C35' : shown.color
  const share = async () => {
    setBusy(true)
    await shareCard(s, step === 'lift' ? lift : undefined, { lift, d })
    setBusy(false)
  }
  const later = { opacity: ph, transform: ph ? 'none' : 'translateY(12px)', transition: 'opacity 400ms ease 250ms, transform 400ms ease 250ms' }
  return (
    <div className="screen" style={{ background: shown.deep, color: '#FFFFFF', transition: 'background-color 700ms ease' }}>
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: '0 24px', textAlign: 'center' }}>
        <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: 2, opacity: 0.9 }}>{step === 'lift' ? `${TH[lift].tab.toUpperCase()} TIER UP` : 'BIG 3 TIER UP'}</span>
        {/* 새 티어로 바뀐 뒤(ph 1)에 빛줄기 */}
        <BigBadge i={shown.i} out={out} inn={inn} fill={fill} shine={ph === 1} style={{ animation: ph ? 'tierPop 700ms cubic-bezier(0.2,0.8,0.2,1) both' : 'up 520ms cubic-bezier(0.2,0.8,0.2,1) both' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: 84 }}>
          <h1 key={shown.i} aria-live="polite" style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1, animation: ph ? 'up 420ms cubic-bezier(0.2,0.8,0.2,1) both' : undefined, opacity: ph ? 1 : 0.75 }}>
            {shown.name()}
          </h1>
          <span style={{ fontSize: 16, fontWeight: 600, opacity: ph ? 0.92 : 0, transition: 'opacity 400ms ease 200ms' }}>
            {step === 'lift'
              ? L(`${TH[lift].name} ${TIERS[from].name()}에서 ${t.tier.i - from}단계 올랐어요`, `${TH[lift].name}: up ${t.tier.i - from} from ${TIERS[from].name()}`)
              : L(`3대 ${TIERS[from].name()}에서 ${t.tier.i - from}단계 올랐어요`, `Big 3: up ${t.tier.i - from} from ${TIERS[from].name()}`)}
          </span>
        </div>
        <div style={{ width: '100%', marginTop: 8, padding: '16px 18px', borderRadius: 16, background: 'rgba(255,255,255,0.14)', display: 'flex', flexDirection: 'column', gap: 10, ...later }}>
          {rows.map(([a, v]) => (
            <div key={a} className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15 }}>
              <span style={{ opacity: 0.88 }}>{a}</span>
              <span style={{ fontWeight: 800 }}>{v}</span>
            </div>
          ))}
        </div>
      </main>
      <div style={{ padding: '12px 20px var(--safe-bot)', display: 'flex', flexDirection: 'column', gap: 8, ...later }}>
        <button disabled={busy || !ph} onClick={share} style={{ height: 56, borderRadius: 14, background: '#FFFFFF', color: t.tier.deep, fontSize: 17, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <ShareIcon color={t.tier.deep} />
          {busy ? L('만드는 중…', 'Making…') : L('인스타 스토리에 공유', 'Share to Instagram story')}
        </button>
        <button disabled={!ph} onClick={() => (more ? onNext() : then === 'etc' ? go({ name: 'etcLobby' }) : go({ name: 'lift', lift }))} style={{ height: 52, borderRadius: 14, color: '#FFFFFF', fontSize: 16, fontWeight: 700 }}>
          {more ? L('3대 티어도 올랐어요 ›', 'Your Big 3 tier went up too ›') : L('확인', 'Done')}
        </button>
      </div>
    </div>
  )
}

/**
 * 내 티어 보기 (홈 티어 카드를 누르면). 승급 화면과 같은 모양, 애니메이션 없이.
 * 버튼: 공유 / ○○ 훈련하기 (3대는 무슨 훈련을 할지 고른다)
 */
export function TierView({ lift, go, intro }: { lift?: Big3; go: Go; intro?: boolean }) {
  /** intro: 홈 3대 티어에서 색이 다 채워진 뒤 — 배지가 은은하게 뜨고 아래 내용이 차례로 */
  const step = (n: number): React.CSSProperties | undefined => (intro ? { animation: `liftIn 420ms cubic-bezier(0.2,0.8,0.2,1) ${700 + n * 140}ms both` } : undefined)
  const s = useApp()
  const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState(false)
  const b = s.settings.body
  const t = lift ? liftTier(s, lift) : overallTier(s)
  if (!t || !b) return null
  const u = s.settings.unit
  const sum = total(s)
  const [out, inn] = SHAPES[lift ?? 'all']
  const fill = t.tier.i === 6 ? '#2C2C35' : t.tier.color
  const rows: [string, React.ReactNode][] = lift
    ? [
        [`${TH[lift].name} 1RM`, `${fmt(s.lifts[lift].oneRM)}${u}`],
        [L('체중 대비', 'vs bodyweight'), ratioText(s.lifts[lift].oneRM, b.weight)],
        [L('다음 티어', 'Next tier'), nextText(t, u)],
      ]
    : [
        [L('3대 합계', 'Big 3 total'), `${fmt(sum)}${u} · ${ratioText(sum, b.weight, 1)}`],
        ['DOTS', String(Math.round(t.score))],
        [L('다음 티어', 'Next tier'), nextText(t, u)],
      ]
  const share = async () => {
    setBusy(true)
    await shareCard(s, lift)
    setBusy(false)
  }
  // 홈 위 카드가 이 종목 카드로 바뀐다
  const train = (k: Big3 | 'O' | 'E') => go(k === 'E' ? { name: 'etc' } : { name: 'lift', lift: k })
  return (
    <div className="screen" style={{ background: t.tier.deep, color: '#FFFFFF' }}>
      {/* 홈 위 카드 안에서 열린다 (뒤로가기 없음, 아래로 내려 닫기) */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: '16px 24px 0', textAlign: 'center' }}>
        <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: 2, opacity: 0.9, ...step(0) }}>{lift ? `${TH[lift].tab.toUpperCase()} TIER` : 'BIG 3 TIER'}</span>
        <BigBadge i={t.tier.i} out={out} inn={inn} fill={fill} style={{ animation: intro ? 'tierSoft 700ms ease 420ms both' : 'up 520ms cubic-bezier(0.2,0.8,0.2,1) both' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, ...step(1) }}>
          <h1 style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1 }}>{t.tier.name()}</h1>
          {/* DOTS(종목은 1RM)와 상위 %를 두 줄로 */}
          <span className="num" style={{ fontSize: 16, fontWeight: 600, opacity: 0.92 }}>
            {lift ? `1RM ${fmt(s.lifts[lift].oneRM)}${u}` : `DOTS ${Math.round(t.score)}`}
          </span>
          <span className="num" style={{ fontSize: 18, fontWeight: 800 }}>
            {myTopText(t)}
          </span>
        </div>
        {!lift && (
          // 종목 1RM: 세 칸 나란히
          <div style={{ width: '100%', marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, ...step(2) }}>
            {(['B', 'D', 'S'] as Big3[]).map((k) => {
              const lt = tierInfo(s.lifts[k].oneRM, b.weight, b.sex, u, k)
              return (
                <div key={k} className="num" aria-label={`${TH[k].name} 1RM ${fmt(s.lifts[k].oneRM)}${u}, ${lt.tier.name()}`} style={{ padding: '12px 6px', borderRadius: 14, background: 'rgba(255,255,255,0.14)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <LiftMark lift={k} size={26} line={t.tier.deep} />
                  <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.85 }}>{TH[k].name}</span>
                  <span style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.15 }}>
                    {fmt(s.lifts[k].oneRM)}
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{u}</span>
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 700, opacity: 0.85 }}>{lt.tier.name()}</span>
                </div>
              )
            })}
          </div>
        )}
        <div style={{ width: '100%', marginTop: lift ? 8 : -12, padding: '16px 18px', borderRadius: 16, background: 'rgba(255,255,255,0.14)', display: 'flex', flexDirection: 'column', gap: 10, ...step(3) }}>
          {rows.map(([a, v]) => (
            <div key={a} className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15 }}>
              <span style={{ opacity: 0.88 }}>{a}</span>
              <span style={{ fontWeight: 800 }}>{v}</span>
            </div>
          ))}
        </div>
      </main>
      {/* 공유는 작은 글씨, 그 아래 훈련하기 */}
      <div style={{ padding: '8px 20px var(--safe-bot)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, ...step(4) }}>
        <button disabled={busy} onClick={share} style={{ height: 40, padding: '0 12px', color: '#FFFFFF', fontSize: 14, fontWeight: 700, opacity: 0.9, display: 'flex', alignItems: 'center', gap: 6 }}>
          <ShareIcon color="#FFFFFF" />
          {busy ? L('만드는 중…', 'Making…') : L('공유', 'Share')}
        </button>
        <button onClick={() => (lift ? train(lift) : setPick(true))} style={{ width: '100%', height: 56, borderRadius: 14, background: '#FFFFFF', color: t.tier.deep, fontSize: 17, fontWeight: 800 }}>
          {lift ? L(`${TH[lift].name} 훈련하기`, `Train ${TH[lift].tab}`) : L('훈련하기', 'Train')}
        </button>
      </div>
      {pick && (
        <Sheet onClose={() => setPick(false)} title={L('무슨 훈련을 할까요?', 'What will you train?')}>
          {/* 홈 훈련 기록하기 카드와 같은 모양 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {CARD_ORDER.map((k) => (
              <button key={k} onClick={() => train(k)} aria-label={L(`${TH[k].name} 훈련하기`, `Train ${TH[k].tab}`)} style={{ borderRadius: 16, background: TH[k].acc, color: TH[k].on, padding: 14, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8, minHeight: 140 }}>
                <CardFace k={k} est={cardEst(s, k)} live={s.active?.lift === k} main={mainText(s, k)} />
              </button>
            ))}
          </div>
          {/* 홈처럼 아래 OHP · ETC */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            {(['O', 'E'] as const).map((k) => {
              const th = k === 'E' ? ETC_TH : TH[k]
              return (
                <button key={k} onClick={() => train(k)} aria-label={k === 'E' ? L('자유 훈련', 'Free training') : L('OHP 훈련하기', 'Train OHP')} style={{ height: 56, borderRadius: 16, background: th.acc, color: th.on, padding: '0 16px', textAlign: 'left', fontSize: 20, fontWeight: 900 }}>
                  {k === 'E' ? 'ETC' : 'OHP'}
                </button>
              )
            })}
          </div>
        </Sheet>
      )}
    </div>
  )
}


/** 어두운 배경에서 잘 보이는 티어 색 (다크 모드 글자 색과 같음) */
const ON_DARK = ['#B0B8C1', '#E39A6A', '#C3CBD8', '#F2C14E', '#4FD1CE', '#7FB0FF', '#F2F4F6', '#C4B5FD', '#FDA4AF', '#F4EFF8']

/**
 * 인스타 스토리 공유 카드 (1080×1920) 그려서 공유 시트로, 안 되면 내려받기.
 * lift가 있으면 그 종목 카드. gain이 있으면 오른 무게를 (+무게)로.
 */
export async function shareCard(s: AppState, lift?: Big3, gain?: Gain) {
  const b = s.settings.body
  const t = lift ? liftTier(s, lift) : overallTier(s)
  if (!t || !b) return
  const u = s.settings.unit
  const W = 1080
  const H = 1920
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d')
  if (!c) return
  const font = (w: number, px: number) => `${w} ${px}px -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif`
  const g = gain && gain.d > 0 ? gain : undefined
  c.fillStyle = '#12161C'
  c.fillRect(0, 0, W, H)
  c.textBaseline = 'top'
  // 위: 로고, 날짜
  c.fillStyle = '#FFFFFF'
  c.font = font(800, 54)
  c.fillText('ST LOG', 86, 150)
  c.font = font(500, 36)
  c.fillStyle = '#B0B8C1'
  c.textAlign = 'right'
  const dd = today().split('-')
  c.fillText(`${dd[0]}. ${+dd[1]}. ${+dd[2]}`, W - 86, 160)
  c.textAlign = 'center'
  // 배지 (3대 육각형, 종목 모양)
  const cx = W / 2
  const sc = 7.2
  const [out, inn] = SHAPES[lift ?? 'all']
  c.save()
  c.translate(cx - 24 * sc, 520 - 24 * sc)
  c.scale(sc, sc)
  if (t.tier.i === 9) {
    // 미라클: 우윳빛 그라데이션
    const gr = c.createLinearGradient(0, 0, 48, 48)
    PEARL.forEach((col, k) => gr.addColorStop(k / (PEARL.length - 1), col))
    c.fillStyle = gr
  } else c.fillStyle = t.tier.i === 6 ? '#2C2C35' : t.tier.color
  c.fill(new Path2D(out))
  if (t.tier.i === 6) {
    c.strokeStyle = '#FFFFFF'
    c.lineWidth = 0.8
    c.stroke(new Path2D(out))
  }
  c.strokeStyle = t.tier.i === 9 ? PEARL_LINE : 'rgba(255,255,255,0.8)'
  c.lineWidth = 2.2
  c.lineJoin = 'round'
  c.stroke(new Path2D(inn))
  c.restore()
  // 티어 이름
  c.fillStyle = ON_DARK[t.tier.i]
  c.font = font(700, 40)
  const head = lift ? `${TH[lift].tab.toUpperCase()} · ${t.tier.en.toUpperCase()}` : t.tier.en.toUpperCase().split('').join(' ')
  c.fillText(head, cx, 730)
  // 큰 숫자 + 단위 (+무게는 종목 카드에서만, 3대 카드는 종목 칸 딱지로)
  const big = fmt(lift ? s.lifts[lift].oneRM : total(s))
  c.font = font(900, 200)
  const bw = c.measureText(big).width
  c.font = font(700, 76)
  const uw = c.measureText(u).width
  const gainBig = g && lift && g.lift === lift ? ` +${fmt(g.d)}` : ''
  c.font = font(800, 64)
  const gw = gainBig ? c.measureText(gainBig).width : 0
  const x0 = cx - (bw + 16 + uw + gw) / 2
  c.textAlign = 'left'
  c.fillStyle = '#FFFFFF'
  c.font = font(900, 200)
  c.fillText(big, x0, 800)
  c.fillStyle = '#B0B8C1'
  c.font = font(700, 76)
  c.fillText(u, x0 + bw + 16, 900)
  if (gainBig && g) {
    c.fillStyle = BRIGHT[g.lift]
    c.font = font(800, 64)
    c.fillText(gainBig, x0 + bw + 16 + uw, 905)
  }
  c.textAlign = 'center'
  c.fillStyle = '#B0B8C1'
  c.font = font(500, 40)
  const sub = lift
    ? `${TH[lift].name} 1RM · ${ratioText(s.lifts[lift].oneRM, b.weight)}`
    : `${isEn() ? 'Big 3 total' : '3대 합계'} · DOTS ${Math.round(t.score)} · ${ratioText(total(s), b.weight, 1)}`
  c.fillText(sub, cx, 1040)
  // 종목 칸 (3대 카드만)
  if (!lift) {
    const bxw = (W - 86 * 2 - 2 * 24) / 3
    ;(['S', 'B', 'D'] as Big3[]).forEach((k, i) => {
      const x = 86 + i * (bxw + 24)
      c.fillStyle = '#1E242C'
      c.beginPath()
      c.roundRect(x, 1150, bxw, 220, 36)
      c.fill()
      c.fillStyle = BRIGHT[k]
      c.font = font(800, 38)
      c.fillText(k, x + bxw / 2, 1190)
      c.fillStyle = '#FFFFFF'
      c.font = font(800, 66)
      c.fillText(fmt(s.lifts[k].oneRM), x + bxw / 2, 1254)
      // 오른 종목: 칸 오른쪽 위 모서리에 +무게 딱지
      if (g && g.lift === k) {
        const txt = `+${fmt(g.d)}`
        c.font = font(900, 34)
        const pw = c.measureText(txt).width + 40
        const ph = 58
        const px = x + bxw - pw + 14
        const py = 1150 - ph / 2 + 4
        c.fillStyle = BRIGHT[k]
        c.beginPath()
        c.roundRect(px, py, pw, ph, ph / 2)
        c.fill()
        c.strokeStyle = '#12161C'
        c.lineWidth = 6
        c.stroke()
        c.fillStyle = '#12161C'
        c.textBaseline = 'middle'
        c.fillText(txt, px + pw / 2, py + ph / 2 + 2)
        c.textBaseline = 'top'
      }
    })
  } else {
    // 종목 카드: 다음 티어까지
    c.fillStyle = '#1E242C'
    c.beginPath()
    c.roundRect(86, 1150, W - 172, 160, 36)
    c.fill()
    c.fillStyle = '#FFFFFF'
    c.font = font(700, 44)
    c.fillText(t.next ? (isEn() ? `${fmt(t.need)}${u} to ${t.next.en}` : `${t.next.name()}까지 +${fmt(t.need)}${u}`) : isEn() ? 'Top tier' : '최고 티어', cx, 1205)
  }
  // 아래: 부제, 계정
  c.fillStyle = '#B0B8C1'
  c.font = font(500, 36)
  c.fillText(isEn() ? 'A powerlifting app by a pharmacy student with a 500kg total' : '3대 500 약대생의 파워리프팅 전용 앱', cx, 1700)
  c.fillStyle = '#FFFFFF'
  c.font = font(700, 40)
  c.fillText('@pharmaco_lifting_stlog', cx, 1760)

  const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, 'image/png'))
  if (!blob) return
  const file = new File([blob], lift ? `stlog-${lift}-tier.png` : 'stlog-tier.png', { type: 'image/png' })
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] })
      return
    }
  } catch {
    // 취소했거나 공유가 안 되면 끝
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
