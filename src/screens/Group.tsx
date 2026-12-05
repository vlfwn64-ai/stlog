import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { LiftKey, Unit } from '../logic/program'
import { programOf, sessionTag } from '../logic/programs'
import { addEtcLog, convW, deleteGroup, linkedEtc, setGroupTime } from '../actions'
import type { EtcItem, EtcLog, SessionLog, SetRow } from '../store'
import { useApp } from '../store'
import type { Theme } from '../theme'
import { ETC_TH, TH, chipColors, dropsText, fmt, rpeText, chipText } from '../theme'
import { L, dayTitle } from '../i18n'
import { Confirm, Sheet } from '../ui'
import { Dial } from '../dial'
import type { Go, Route } from '../App'

/* ───────── 세트 네모 칸: 무게 / 밑에 작게 ×횟수. 46×46 정사각형, 한 줄에 5칸 ───────── */

const BOX = 46
const BOX_GAP = 6
const ROW_W = BOX * 5 + BOX_GAP * 4

/** 3대 세트: 탑 원색 · 백오프 연한 색 (세트 종류 색) / 자유 운동: 흰 칸 + 테두리 */
export function SetBoxes({ sets, lift, line, from, to }: { sets: SetRow[]; lift?: LiftKey; line?: string; from?: Unit; to?: Unit }) {
  const work = sets.filter((r) => r.done && r.type !== 'W')
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: BOX_GAP, maxWidth: ROW_W }}>
      {work.map((r) => {
        const c = lift ? chipColors(r.type, lift) : null
        const box: CSSProperties = c && r.type !== 'N' ? { background: c.bg, border: `1.5px solid ${c.bg}`, color: c.fg } : { background: 'var(--surface)', border: `1.5px solid ${line ?? ETC_TH.boxLine}`, color: 'var(--ink)' }
        const w = from && to ? convW(r.weight, from, to) : r.weight
        const reps = r.rpe === 'fail' && r.got !== undefined ? r.got : r.reps
        return (
          <span key={r.id} style={{ width: BOX, height: BOX, flexShrink: 0, boxSizing: 'border-box', borderRadius: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', ...box }}>
            <span className="num" style={{ fontSize: w >= 1000 || (!Number.isInteger(w) && w >= 100) ? 13 : 15, fontWeight: 700, lineHeight: 1.2 }}>
              {w ? fmt(w) : L('체중', 'BW')}
            </span>
            <span className="num" style={{ fontSize: 11, opacity: c && r.type !== 'N' ? 0.85 : 1, color: c && r.type !== 'N' ? undefined : 'var(--mute)' }}>
              ×{reps}
            </span>
          </span>
        )
      })}
    </div>
  )
}

/* ───────── 운동 시간 · 종목 · 세트 ───────── */

const hm = (ms: number) => {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
export const durText = (ms: number) => {
  const m = Math.max(1, Math.round(ms / 60000))
  return m >= 60 ? L(`${Math.floor(m / 60)}시간 ${m % 60}분`, `${Math.floor(m / 60)}h ${m % 60}m`) : L(`${m}분`, `${m} min`)
}

/** 묶음 시간: 3대 시작 ~ 마지막 자유 훈련 끝 */
export function groupSpan(x: SessionLog, etcs: EtcLog[]): { start: number; end: number } | null {
  const start = x.start ?? (etcs.find((l) => l.start)?.start || undefined)
  const ends = [x.end ?? 0, ...etcs.map((l) => l.end || 0)]
  const end = Math.max(...ends)
  if (!start || !end || end < start) return null
  return { start, end }
}

const doneN = (sets: SetRow[]) => sets.filter((r) => r.done && r.type !== 'W').length

function TopLine({ span, kinds, sets, onTime }: { span: { start: number; end: number } | null; kinds: number; sets: number; onTime?: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: onTime ? 8 : 10, padding: '0 2px', flexWrap: onTime ? 'nowrap' : 'wrap', whiteSpace: 'nowrap' }}>
      {span && (
        <span className="num" style={{ fontSize: 20, fontWeight: 700 }}>
          {durText(span.end - span.start)}
        </span>
      )}
      <span className="num" style={{ fontSize: onTime ? 15 : 17, fontWeight: 700, color: 'var(--ink2)' }}>
        {L(`${kinds}종목 · ${sets}세트`, `${kinds} ex · ${sets} sets`)}
      </span>
      {span && onTime && (
        <button className="num" onClick={onTime} aria-label={L('운동 시간 고치기', 'Edit time')} style={{ marginLeft: 'auto', height: 32, padding: '0 8px', borderRadius: 8, background: 'var(--fill)', fontSize: 14, fontWeight: 700, color: 'var(--ink)', alignSelf: 'center', flexShrink: 0 }}>
          {hm(span.start)} – {hm(span.end)}
        </button>
      )}
    </div>
  )
}

const chip = (t: string) => <span style={{ height: 22, padding: '0 8px', borderRadius: 6, background: 'var(--fill)', fontSize: 12, fontWeight: 700, color: 'var(--ink2)', lineHeight: '22px', whiteSpace: 'nowrap' }}>{t}</span>

function EtcItems({ items, line, su }: { items: EtcItem[]; line: string; su: Unit }) {
  return (
    <div style={{ borderRadius: 14, background: 'var(--fill2)', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8, ...(i ? { borderTop: '1px solid var(--line)', paddingTop: 10 } : {}) }}>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, fontWeight: 700 }}>{L(it.ex.ko, it.ex.en)}</span>
            {it.brand && <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--mute)' }}>{it.brand}</span>}
          </span>
          <SetBoxes sets={it.sets} line={line} from={it.unit ?? su} to={su} />
        </div>
      ))}
    </div>
  )
}

const btnRow = (th: Theme, onDel: () => void, onEdit: () => void) => (
  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
    <button onClick={onDel} style={{ height: 48, borderRadius: 12, background: 'var(--fill)', fontSize: 15, fontWeight: 700, color: 'var(--ink2)' }}>
      {L('삭제', 'Delete')}
    </button>
    <button onClick={onEdit} style={{ height: 48, borderRadius: 12, background: th.acc, color: th.on, fontSize: 15, fontWeight: 700 }}>
      {L('수정', 'Edit')}
    </button>
  </div>
)

/* ───────── 날짜 시트: 3대 + 이어서 한 자유 훈련 = 한 묶음 ───────── */

export function GroupCard({ x, go, back, onClose, onDelete }: { x: SessionLog; go: Go; back: Route; onClose: () => void; onDelete: () => void }) {
  const s = useApp()
  const u = s.settings.unit
  const th = TH[x.lift]
  const etcs = linkedEtc(s, x.id)
  const items = etcs.flatMap((l) => l.items)
  const [open, setOpen] = useState(false)
  const work = x.sets.filter((r) => r.done && r.type !== 'W')
  const sets = doneN(x.sets) + items.reduce((n, it) => n + doneN(it.sets), 0)
  const prog = programOf(x.program)
  return (
    <article style={{ display: 'flex', flexDirection: 'column', gap: 10, borderRadius: 18, border: `2px solid ${th.tint}`, padding: 12 }}>
      <TopLine span={groupSpan(x, etcs)} kinds={1 + items.length} sets={sets} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '0 2px' }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: th.text }}>
          {th.name} · {sessionTag(x)}
        </span>
        {chip(x.vol ? L('볼륨', 'Volume') : x.free ? L('자유 운동', 'Free') : prog.name())}
      </div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? L('세트 접기', 'Collapse sets') : L('세트 펼치기', 'Expand sets')} style={{ borderRadius: 14, background: 'var(--fill2)', padding: open ? '4px 12px' : '10px 12px', display: 'flex', flexDirection: 'column', textAlign: 'left', width: '100%' }}>
        {!open ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
            <span style={{ flex: 1 }}>{work.length ? <SetBoxes sets={x.sets} lift={x.lift} /> : <span style={{ fontSize: 14, color: 'var(--mute)' }}>{L('완료한 세트가 없어요', 'No sets done')}</span>}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B7684" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </span>
        ) : (
          <>
            <span style={{ display: 'flex', justifyContent: 'flex-end', width: '100%', paddingTop: 6 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B7684" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 15l6-6 6 6" />
              </svg>
            </span>
            {work.map((r, i) => {
              const c = chipColors(r.type, x.lift)
              return (
                <span key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, width: '100%', borderTop: i ? '1px solid var(--line)' : undefined }}>
                  <span style={{ width: 28, height: 28, borderRadius: 7, background: c.bg, color: c.fg, fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{chipText(r, work)}</span>
                  <span className="num" style={{ flex: 1, fontSize: 15, fontWeight: 700 }}>
                    {fmt(r.weight)}
                    <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--sub)' }}>{u}</span> × {r.reps}
                    {dropsText(r)}
                  </span>
                  {(r.rpe !== undefined || (r.type === 'S' && r.got !== undefined)) && (
                    <span className="num" style={{ fontSize: 13, fontWeight: 700, color: th.deep }}>
                      {rpeText(r)}
                    </span>
                  )}
                </span>
              )
            })}
          </>
        )}
      </button>
      {x.e1rm !== null && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0 4px' }}>
          <span style={{ fontSize: 14, color: 'var(--sub)' }}>{L('추정 1RM', 'Est. 1RM')}</span>
          <span className="num" style={{ fontSize: 17, fontWeight: 700 }}>
            {fmt(x.e1rm)}
            {u}
          </span>
        </div>
      )}
      {items.length > 0 && (
        <>
          <span style={{ fontSize: 13, fontWeight: 700, color: th.text, padding: '2px 4px 0' }}>{L(`이어서 자유 훈련 · ${items.length}종목`, `Then free training · ${items.length}`)}</span>
          <EtcItems items={items} line={th.boxLine} su={u} />
        </>
      )}
      {btnRow(th, onDelete, () => {
        onClose()
        go({ name: 'group', id: x.id, back })
      })}
    </article>
  )
}

/** 따로 한 자유 훈련 (ETC 색) */
export function EtcCard({ log, go, back, onClose, onDelete }: { log: EtcLog; go: Go; back: Route; onClose: () => void; onDelete: () => void }) {
  const s = useApp()
  const u = s.settings.unit
  const sets = log.items.reduce((n, it) => n + doneN(it.sets), 0)
  const span = log.start && log.end > log.start ? { start: log.start, end: log.end } : null
  return (
    <article style={{ display: 'flex', flexDirection: 'column', gap: 10, borderRadius: 18, border: `2px solid ${ETC_TH.tint}`, padding: 12 }}>
      <TopLine span={span} kinds={log.items.length} sets={sets} />
      <span style={{ fontSize: 13, fontWeight: 700, color: ETC_TH.text, padding: '0 2px' }}>ETC · {L('자유 훈련', 'Free training')}</span>
      <EtcItems items={log.items} line={ETC_TH.boxLine} su={u} />
      {btnRow(ETC_TH, onDelete, () => {
        onClose()
        go({ name: 'etcLog', id: log.id, back })
      })}
    </article>
  )
}

/** 묶음 지우기 확인 */
export function GroupDelete({ x, onCancel, onDone }: { x: SessionLog; onCancel: () => void; onDone: () => void }) {
  const s = useApp()
  const items = linkedEtc(s, x.id).flatMap((l) => l.items)
  return (
    <Confirm
      lift={x.lift}
      eyebrow={`${TH[x.lift].name} · ${dayTitle(x.date)}`}
      title={items.length ? L('이 묶음을 통째로 지울까요?', 'Delete this whole workout?') : L('이 기록을 지울까요?', 'Delete this workout?')}
      rows={[
        [TH[x.lift].name, L(`${doneN(x.sets)}세트`, `${doneN(x.sets)} sets`)],
        ...(items.length ? [[L('이어서 자유 훈련', 'Free training'), L(`${items.length}종목`, `${items.length}`)] as [string, string]] : []),
        [L('다음 훈련 무게', 'Next weights'), L('그대로', 'Unchanged')],
      ]}
      cta={L('지우기', 'Delete')}
      onCancel={onCancel}
      onOk={() => {
        deleteGroup(x.id)
        onDone()
      }}
    />
  )
}

/* ───────── 묶음 수정: 운동 하나씩 눌러 고치기 · 운동 시간 · 전체 삭제 ───────── */

export function GroupEdit({ id, go, back }: { id: string; go: Go; back: Route }) {
  const s = useApp()
  const u = s.settings.unit
  const x = s.sessions.find((ss) => ss.id === id)
  const [del, setDel] = useState(false)
  const [time, setTime] = useState(false)
  if (!x) {
    queueMicrotask(() => go(back))
    return null
  }
  const th = TH[x.lift]
  const etcs = linkedEtc(s, x.id)
  const items = etcs.flatMap((l) => l.items.map((it, i) => ({ it, log: l, i })))
  const span = groupSpan(x, etcs)
  const here: Route = { name: 'group', id, back }
  const sets = doneN(x.sets) + items.reduce((n, o) => n + doneN(o.it.sets), 0)
  if (del) return <GroupDelete x={x} onCancel={() => setDel(false)} onDone={() => go(back)} />

  const row = (badge: ReactNode, badgeStyle: CSSProperties, name: ReactNode, boxes: ReactNode, onEdit: () => void, key: string) => (
    <div key={key} style={{ background: 'var(--fill2)', borderRadius: 16, padding: 12, display: 'flex', gap: 10, alignItems: 'stretch' }}>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ minWidth: 32, height: 32, padding: '0 6px', borderRadius: 9, fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, ...badgeStyle }}>{badge}</span>
          <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>{name}</span>
        </div>
        {boxes}
      </div>
      <button onClick={onEdit} style={{ width: 56, flexShrink: 0, borderRadius: 12, background: 'var(--surface)', border: '1.5px solid var(--line2)', color: 'var(--ink)', fontSize: 15, fontWeight: 700 }}>
        {L('수정', 'Edit')}
      </button>
    </div>
  )

  return (
    <div className="screen">
      <header style={{ position: 'relative', display: 'flex', alignItems: 'center', padding: '12px 12px 8px 8px' }}>
        <button aria-label={L('뒤로', 'Back')} onClick={() => go(back)} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#191F28" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <h1 style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: 20, fontWeight: 700, color: th.text, whiteSpace: 'nowrap' }}>{L(`${dayTitle(x.date).replace(/\s*\(.*\)$/, '')} 기록`, `${dayTitle(x.date)}`)}</h1>
      </header>
      <main className="scroll" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 20px 16px' }}>
        <div style={{ padding: '4px 2px 6px' }}>
          <TopLine span={span} kinds={1 + items.length} sets={sets} onTime={() => setTime(true)} />
        </div>
        {row(x.lift === 'O' ? 'OHP' : x.lift, { background: th.acc, color: th.on }, <span style={{ fontSize: 15, fontWeight: 700 }}>{th.name}</span>, <SetBoxes sets={x.sets} lift={x.lift} />, () => go({ name: 'edit', id: x.id, back: here }), x.id)}
        {items.map(({ it, log, i }) =>
          row(
            'ETC',
            { background: ETC_TH.tint, color: ETC_TH.text },
            <>
              <span style={{ fontSize: 15, fontWeight: 700 }}>{L(it.ex.ko, it.ex.en)}</span>
              {it.brand && <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--mute)' }}>{it.brand}</span>}
            </>,
            <SetBoxes sets={it.sets} line={th.boxLine} from={it.unit ?? u} to={u} />,
            () => go({ name: 'etcEdit', id: log.id, i, back: here }),
            `${log.id}-${i}`,
          ),
        )}
      </main>
      <footer style={{ padding: '10px 20px var(--safe-bot)', display: 'flex', gap: 8 }}>
        <button onClick={() => setDel(true)} style={{ width: 120, flexShrink: 0, height: 56, borderRadius: 14, border: '1.5px solid var(--line)', background: 'var(--surface)', fontSize: 15, fontWeight: 700, color: 'var(--ink2)' }}>
          {L('전체 삭제', 'Delete all')}
        </button>
        <button
          onClick={() => {
            const at = span?.end ?? 0
            const logId = etcs.length ? etcs[etcs.length - 1].id : addEtcLog(x.date, { after: x.id, start: at, end: at })
            go({ name: 'etcLog', id: logId, back: here, pick: true })
          }}
          style={{ flex: 1, height: 56, borderRadius: 14, background: th.acc, color: th.on, fontSize: 17, fontWeight: 700 }}
        >
          {L('+ 자유 운동 추가', '+ Add exercise')}
        </button>
      </footer>
      {time && span && <TimeSheet lift={x.lift} date={x.date} span={span} onClose={() => setTime(false)} onSave={(a, b) => (setGroupTime(x.id, a, b), setTime(false))} />}
    </div>
  )
}

/** 운동 시간 고치기: 시작·끝 시·분 다이얼 */
function TimeSheet({ lift, date, span, onClose, onSave }: { lift: LiftKey; date: string; span: { start: number; end: number }; onClose: () => void; onSave: (start: number, end: number) => void }) {
  const th = TH[lift]
  const d0 = new Date(span.start)
  const d1 = new Date(span.end)
  const [sh, setSh] = useState(d0.getHours())
  const [sm, setSm] = useState(d0.getMinutes())
  const [eh, setEh] = useState(d1.getHours())
  const [em, setEm] = useState(d1.getMinutes())
  const at = (h: number, m: number, base: Date) => new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m).getTime()
  const start = at(sh, sm, d0)
  // 끝이 시작보다 앞이면 다음 날로 넘어간 것
  let end = at(eh, em, d1)
  if (end <= start) end = at(eh, em, new Date(d0.getTime() + 86400000))
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v))
  const col = (label: string, h: number, m: number, setH: (n: number) => void, setM: (n: number) => void) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
      <span style={{ fontSize: 14, fontWeight: 700, color: th.text }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <div style={{ width: 60 }}>
          <Dial lift={lift} name={L(`${label} 시`, `${label} hour`)} value={h} step={1} unit="" onChange={(v) => setH(clamp(v, 23))} />
        </div>
        <span style={{ fontSize: 20, fontWeight: 700 }}>:</span>
        <div style={{ width: 60 }}>
          <Dial lift={lift} name={L(`${label} 분`, `${label} min`)} value={m} step={1} unit="" onChange={(v) => setM(clamp(v, 59))} />
        </div>
      </div>
    </div>
  )
  void date
  return (
    <Sheet
      onClose={onClose}
      title={
        <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', width: '100%' }}>
          {L('운동 시간', 'Workout time')}
          <span className="num" style={{ fontSize: 17, fontWeight: 700, color: th.text }}>
            {durText(end - start)}
          </span>
        </span>
      }
    >
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14 }}>
        {col(L('시작', 'Start'), sh, sm, setSh, setSm)}
        <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--mute)', paddingTop: 26 }}>–</span>
        {col(L('끝', 'End'), eh, em, setEh, setEm)}
      </div>
      <button onClick={() => onSave(start, end)} style={{ height: 56, borderRadius: 14, background: th.acc, color: th.on, fontSize: 17, fontWeight: 700 }}>
        {L('저장', 'Save')}
      </button>
    </Sheet>
  )
}

