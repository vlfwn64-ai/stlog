import { L } from '../i18n'
import type { Level, ProgramId } from '../logic/programs'
import { WEEK_FREQ, byLevel, levelName } from '../logic/programs'
import { TH } from '../theme'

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
      style={{ marginLeft: 'auto', flexShrink: 0, display: 'flex', alignItems: 'baseline', gap: 2, fontSize: 13, fontWeight: 800 }}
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
export function ProgramCards({ level, value, current, compact, onChange }: { level: Level; value: ProgramId; current?: ProgramId; compact?: boolean; onChange: (id: ProgramId) => void }) {
  return (
    <div role="radiogroup" aria-label={L('프로그램', 'Program')} style={{ display: 'flex', flexDirection: 'column', gap: compact ? 8 : 10 }}>
      {/* 카드 오른쪽 위 숫자 설명: 종목별 주당 횟수 */}
      <span aria-hidden="true" className="num" style={{ alignSelf: 'flex-end', display: 'flex', alignItems: 'baseline', gap: 2, fontSize: 12, fontWeight: 700, marginBottom: -2 }}>
        <span style={{ color: 'var(--mute)', fontWeight: 600, marginRight: 4 }}>{L('주당 횟수', 'Per week')}</span>
        {FREQ_LIFTS.map((k, i) => (
          <span key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 2 }}>
            {i > 0 && <span style={{ color: 'var(--line3)', fontWeight: 500 }}>/</span>}
            <span style={{ color: TH[k].text }}>{k === 'O' ? 'OHP' : k}</span>
          </span>
        ))}
      </span>
      {byLevel(level).map((p) => {
        const on = p.id === value
        return (
          <button
            key={p.id}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(p.id)}
            style={{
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
                <span style={{ fontSize: compact ? 16 : 17, fontWeight: 800, color: 'var(--ink)' }}>{p.name()}</span>
                {!compact && p.rec && <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: '#E8F0FE', color: '#1B64DA', fontSize: 12, fontWeight: 700, lineHeight: '20px' }}>{L('추천', 'Pick')}</span>}
                {current === p.id && <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: 'var(--fill)', color: 'var(--ink2)', fontSize: 12, fontWeight: 700, lineHeight: '20px' }}>{L('지금', 'Now')}</span>}
                <WeekFreq id={p.id} />
              </span>
              {!compact && <span style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--sub)' }}>{p.desc()}</span>}
              <span className="num" style={{ fontSize: 13, fontWeight: compact ? 400 : 700, color: compact ? 'var(--sub)' : 'var(--ink2)' }}>
                {p.flow()}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
