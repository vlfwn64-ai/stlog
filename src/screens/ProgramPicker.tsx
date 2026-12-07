import { L } from '../i18n'
import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { LiftKey } from '../logic/program'
import type { Level, ProgramId } from '../logic/programs'
import { WEEK_FREQ, byLevel, levelName, programOf } from '../logic/programs'
import { COMMON_NOTES, PROGRAM_INFO } from '../logic/programInfo'
import { TH } from '../theme'
import { weekHead } from '../i18n'

/** 훈련 요일 고르기: 월요일부터, 누르면 켜고 끔 (하나는 남김) */
/** 프로그램 목록 아래 글씨 버튼: 프로그램 없이 자유 기록으로 시작 */
export function FreeStart({ disabled, onClick }: { disabled?: boolean; onClick: () => void }) {
  return (
    <button disabled={disabled} onClick={onClick} style={{ alignSelf: 'center', minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 600, color: disabled ? 'var(--faint)' : 'var(--sub)', textDecoration: 'underline', textUnderlineOffset: 3 }}>
      {L('프로그램 없이 자유 기록으로 시작하기', 'Start with free logging, no program')}
    </button>
  )
}

export function DayChips({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  const head = weekHead()
  return (
    <div role="group" aria-label={L('훈련 요일', 'Training days')} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const on = value.includes(d)
        return (
          <button
            key={d}
            aria-pressed={on}
            onClick={() => (on ? value.length > 1 && onChange(value.filter((x) => x !== d)) : onChange([...value, d].sort()))}
            style={{ height: 44, borderRadius: 12, fontSize: 15, fontWeight: 700, background: on ? 'var(--ink)' : 'var(--fill)', color: on ? 'var(--onInk)' : 'var(--sub)' }}
          >
            {head[d]}
          </button>
        )
      })}
    </div>
  )
}

const FREQ_LIFTS = ['B', 'D', 'S', 'O'] as const
/** 1.5 → "1.5", 없음 → "–" */
const freqText = (n: number | null) => (n === null ? '–' : String(n))

/** 종목별 주당 횟수: 종목 색 숫자로 1/1/1/1 (B · D · S · OHP) */
export function WeekFreq({ id }: { id: ProgramId }) {
  const f = WEEK_FREQ[id]
  return (
    <span
      className="num"
      aria-label={L(`주당 횟수 벤치 ${freqText(f[0])}, 데드 ${freqText(f[1])}, 스쿼트 ${freqText(f[2])}, OHP ${freqText(f[3])}`, `Per week: bench ${freqText(f[0])}, deadlift ${freqText(f[1])}, squat ${freqText(f[2])}, OHP ${freqText(f[3])}`)}
      style={{ marginLeft: 'auto', flexShrink: 0, display: 'flex', alignItems: 'baseline', gap: 2, fontSize: 13, fontWeight: 700 }}
    >
      <span aria-hidden="true" style={{ fontSize: 11, fontWeight: 600, color: 'var(--mute)', marginRight: 3 }}>{L('주', '/wk')}</span>
      {FREQ_LIFTS.map((k, i) => (
        <span key={k} aria-hidden="true" style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
          {i > 0 && <span style={{ color: 'var(--line3)', fontWeight: 500 }}>/</span>}
          <span style={{ color: f[i] === null ? 'var(--faint)' : TH[k].text }}>{freqText(f[i])}</span>
        </span>
      ))}
    </span>
  )
}

/** 수준 탭 (초급·중급·고급) */
export function LevelTabs({ value, rec, onChange }: { value: Level; rec?: Level; onChange: (lv: Level) => void }) {
  return (
    <div role="group" aria-label={L('수준', 'Level')} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', background: 'var(--fill)', borderRadius: 12, padding: 3 }}>
      {([0, 1, 2] as Level[]).map((lv) => {
        const on = lv === value
        return (
          <button
            key={lv}
            aria-pressed={on}
            onClick={() => onChange(lv)}
            style={{ height: 40, borderRadius: 10, fontSize: 15, background: on ? 'var(--pill)' : 'transparent', fontWeight: on ? 700 : 500, color: on ? 'var(--ink)' : 'var(--sub)', boxShadow: on ? '0 1px 2px rgba(0,0,0,0.08)' : 'none', whiteSpace: 'nowrap' }}
          >
            {levelName(lv)}
            {rec === lv ? ` · ${L('추천', 'pick')}` : ''}
          </button>
        )
      })}
    </div>
  )
}

/** 수준별 프로그램 중 고르기. compact면 이름·흐름만 (설정) */
export function ProgramCards({ level, value, current, compact, only, onChange }: { level: Level; value: ProgramId; current?: ProgramId; compact?: boolean; /** 이 프로그램 하나만 크게 (온보딩 추천) */ only?: ProgramId; onChange: (id: ProgramId) => void }) {
  const [detail, setDetail] = useState<ProgramId | null>(null)
  return (
    <>
    {detail && (
      <ProgramDetail
        start={detail}
        current={current}
        onClose={() => setDetail(null)}
        onPick={(id) => {
          onChange(id)
          setDetail(null)
        }}
      />
    )}
    <div role="radiogroup" aria-label={L('프로그램', 'Program')} style={{ display: 'flex', flexDirection: 'column', gap: compact ? 8 : 10 }}>
      {/* 카드 오른쪽 위 숫자 설명: 종목별 주당 횟수 */}
      {!only && <span aria-hidden="true" className="num" style={{ alignSelf: 'flex-end', display: 'flex', alignItems: 'baseline', gap: 2, fontSize: 12, fontWeight: 700, marginBottom: -2 }}>
        <span style={{ color: 'var(--mute)', fontWeight: 600, marginRight: 4 }}>{L('주당 횟수', 'Per week')}</span>
        {FREQ_LIFTS.map((k, i) => (
          <span key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
            {i > 0 && <span style={{ color: 'var(--line3)', fontWeight: 500 }}>/</span>}
            <span style={{ color: TH[k].text }}>{k === 'O' ? 'OHP' : k}</span>
          </span>
        ))}
      </span>}
      {byLevel(level).filter((p) => !only || p.id === only).map((p) => {
        const on = p.id === value
        return (
          <div key={p.id} style={{ position: 'relative' }}>
          <button
            role="radio"
            aria-checked={on}
            onClick={() => onChange(p.id)}
            style={{
              width: '100%',
              textAlign: 'left',
              borderRadius: compact ? 14 : 16,
              border: on ? '2px solid var(--ink)' : '1.5px solid var(--line)',
              background: 'var(--surface)',
              // 고른 칸은 테두리가 0.5px 두꺼우니 안쪽을 그만큼 줄여 높이가 그대로
              padding: compact ? (on ? '13.5px 15.5px' : '14px 16px') : on ? 15.5 : 16,
              minHeight: compact ? 78 : undefined,
              boxSizing: 'border-box',
              display: 'flex',
              gap: 12,
              alignItems: compact ? 'center' : 'flex-start',
            }}
          >
            <span
              aria-hidden="true"
              style={{ width: 22, height: 22, flexShrink: 0, marginTop: compact ? 0 : 1, borderRadius: 11, border: on ? 'none' : '2px solid var(--line2)', background: on ? 'var(--ink)' : 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <span style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--onInk)', opacity: on ? 1 : 0 }} />
            </span>
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: compact ? 2 : 6 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: compact ? 15 : 17, fontWeight: 700, color: 'var(--ink)' }}>{p.name()}</span>
                {!compact && p.rec && <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: '#E8F0FE', color: '#1B64DA', fontSize: 12, fontWeight: 700, lineHeight: '20px' }}>{L('추천', 'Pick')}</span>}
                {current === p.id && <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: 'var(--fill)', color: 'var(--ink2)', fontSize: 12, fontWeight: 700, lineHeight: '20px' }}>{L('지금', 'Now')}</span>}
                <WeekFreq id={p.id} />
              </span>
              {!compact && <span style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--sub)' }}>{p.desc()}</span>}
              <span className="num" style={{ fontSize: 13, fontWeight: compact ? 400 : 700, color: compact ? 'var(--sub)' : 'var(--ink2)', paddingRight: 56 }}>
                {p.flow()}
              </span>
            </span>
          </button>
          {/* 오른쪽 아래: 자세히 (카드 버튼 밖에 따로 둔다) */}
          <button
            onClick={() => setDetail(p.id)}
            aria-label={L(`${p.name()} 자세히`, `${p.name()} details`)}
            style={{ position: 'absolute', right: 8, bottom: 6, height: 32, padding: '0 8px', borderRadius: 8, fontSize: 13, fontWeight: 700, color: 'var(--sub)', display: 'flex', alignItems: 'center', gap: 1 }}
          >
            {L('자세히', 'Details')}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
          </div>
        )
      })}
    </div>
    </>
  )
}

const LIFT_NAME = (k: LiftKey) => (k === 'B' ? L('벤치', 'Bench') : k === 'D' ? L('데드', 'Deadlift') : k === 'S' ? L('스쿼트', 'Squat') : 'OHP')

/** {B} {D} {S} {O}를 종목 색 이름으로 */
function Rich({ text }: { text: string }) {
  const parts = text.split(/\{([BDSO])\}/)
  return (
    <>
      {parts.map((t, i) =>
        i % 2 === 1 ? (
          <b key={i} style={{ color: TH[t as LiftKey].text, fontWeight: 700 }}>
            {LIFT_NAME(t as LiftKey)}
          </b>
        ) : (
          <Fragment key={i}>{t}</Fragment>
        ),
      )}
    </>
  )
}

/** 수준 순서대로 모든 프로그램 (자세히 보기에서 옆으로 넘기는 순서) */
const ALL = ([0, 1, 2] as Level[]).flatMap((lv) => byLevel(lv))

/** 프로그램 자세히 (새 페이지): 간단한 설명 + 자세한 설명, 옆으로 밀면 다른 프로그램 */
export function ProgramDetail({ start, current, onClose, onPick }: { start: ProgramId; current?: ProgramId; onClose: () => void; onPick?: (id: ProgramId) => void }) {
  const [idx, setIdx] = useState(Math.max(0, ALL.findIndex((p) => p.id === start)))
  const pager = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = pager.current
    if (el) el.scrollLeft = idx * el.clientWidth
    // 처음 한 번만 (시작 프로그램으로)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const go = (i: number) => {
    const el = pager.current
    if (!el) return
    el.scrollTo({ left: Math.max(0, Math.min(ALL.length - 1, i)) * el.clientWidth, behavior: 'smooth' })
  }
  const onScroll = () => {
    const el = pager.current
    if (!el) return
    const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth))
    if (i !== idx) {
      setIdx(i)
    }
  }
  const p = ALL[idx]
  const host = document.querySelector('.app') ?? document.body
  const arrow = (dir: -1 | 1): ReactNode => (
    <button
      onClick={() => go(idx + dir)}
      disabled={dir < 0 ? idx === 0 : idx === ALL.length - 1}
      aria-label={dir < 0 ? L('이전 프로그램', 'Previous program') : L('다음 프로그램', 'Next program')}
      style={{ width: 36, height: 36, borderRadius: 18, background: 'var(--fill)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: (dir < 0 ? idx === 0 : idx === ALL.length - 1) ? 0.35 : 1 }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={dir < 0 ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
      </svg>
    </button>
  )
  // 새 페이지: 화면 전체를 덮는다 (설정 시트·온보딩 위로)
  return createPortal(
    <div className="screen" role="dialog" aria-modal="true" aria-label={L('프로그램 자세히', 'Program details')} style={{ position: 'absolute', inset: 0, zIndex: 30, background: 'var(--bg)', animation: 'fromRight 260ms cubic-bezier(0.2,0.8,0.2,1) both' }}>
      {/* 위: 뒤로 · 지금 몇 번째인지(점) · 이전·다음 */}
      <header style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px 10px 8px', borderBottom: '1px solid var(--fill)' }}>
        <button onClick={onClose} aria-label={L('뒤로', 'Back')} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#191F28" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--mute)' }}>
            {levelName(p.level)} · {idx + 1}/{ALL.length}
          </span>
          <span style={{ display: 'flex', gap: 4 }} aria-hidden="true">
            {ALL.map((x, i) => (
              <span key={x.id} style={{ width: i === idx ? 14 : 6, height: 6, borderRadius: 3, background: i === idx ? 'var(--ink)' : 'var(--line2)', transition: 'width 200ms ease' }} />
            ))}
          </span>
        </div>
        {arrow(-1)}
        {arrow(1)}
      </header>

      <div ref={pager} onScroll={onScroll} style={{ flex: 1, minHeight: 0, display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', overscrollBehaviorX: 'contain', touchAction: 'pan-x pan-y' }}>
        {ALL.map((x) => {
          const info = PROGRAM_INFO[x.id]
          return (
            <article key={x.id} className="scroll" style={{ flex: '0 0 100%', height: '100%', overflowY: 'auto', scrollSnapAlign: 'start', boxSizing: 'border-box', padding: '16px 20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <header style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: 20, fontWeight: 700 }}>{x.name()}</h2>
                  {x.rec && <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: '#E8F0FE', color: '#1B64DA', fontSize: 12, fontWeight: 700, lineHeight: '20px' }}>{L('추천', 'Pick')}</span>}
                  {current === x.id && <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: 'var(--fill)', color: 'var(--ink2)', fontSize: 12, fontWeight: 700, lineHeight: '20px' }}>{L('지금', 'Now')}</span>}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="num" style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink2)' }}>{x.flow()}</span>
                  <WeekFreq id={x.id} />
                </span>
              </header>

              {/* 간단한 설명 */}
              <div style={{ background: 'var(--fill2)', borderRadius: 14, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.55 }}>
                  <Rich text={L(...info.short)} />
                </span>
                <span style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--sub)' }}>
                  {L('이런 분께', 'Best for')} · <Rich text={L(...info.who)} />
                </span>
              </div>

              {/* 자세한 설명 */}
              {info.sections.map((sec) => (
                <section key={sec.title[0]} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700 }}>{L(...sec.title)}</h3>
                  <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {sec.items.map((it) => (
                      <li key={it[0]} className="num" style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--ink2)' }}>
                        <Rich text={L(...it)} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              <section style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 4 }}>
                <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--mute)' }}>{L('모든 프로그램 공통', 'All programs')}</h3>
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {COMMON_NOTES.map((it) => (
                    <li key={it[0]} style={{ fontSize: 12, lineHeight: 1.55, color: 'var(--mute)' }}>
                      {L(...it)}
                    </li>
                  ))}
                </ul>
              </section>
            </article>
          )
        })}
      </div>

      <div style={{ display: 'flex', gap: 8, padding: '10px 20px var(--safe-bot)', borderTop: '1px solid var(--fill)', background: 'var(--bg)' }}>
        <button onClick={onClose} style={{ width: 96, flexShrink: 0, height: 52, borderRadius: 14, background: 'var(--fill)', fontSize: 15, fontWeight: 700, color: 'var(--ink2)' }}>
          {L('닫기', 'Close')}
        </button>
        {onPick && (
          <button onClick={() => onPick(p.id)} style={{ flex: 1, height: 52, borderRadius: 14, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 15, fontWeight: 700 }}>
            {L(`${programOf(p.id).name()} 고르기`, `Choose ${programOf(p.id).name()}`)}
          </button>
        )}
      </div>
    </div>,
    host,
  )
}
