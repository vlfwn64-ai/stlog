// OHP: 프로그램이 OHP를 처방하지 않을 때의 화면 (자유 기록 + 1RM 추이), OHP 1RM 다이얼 시트
import { L, setsLabel } from '../i18n'
import { useState } from 'react'
import { stepOf } from '../logic/program'
import { cancelWorkout, setOhpRM, skipOhpRM, startFreeWorkout } from '../actions'
import { Dial } from '../dial'
import type { AppState, SessionLog } from '../store'
import { useApp } from '../store'
import { TH, fmt, md, rpeText } from '../theme'
import { Confirm, LiftChart, PillToggle, RangeTabs, Sheet } from '../ui'
import type { Range } from '../ui'
import type { Go } from '../App'
import { latestEst, liftPoints } from './Home'
import DaySheet from './DaySheet'
import { LiftTabs } from './Etc'

/** OHP 1RM 다이얼 (처음 OHP 화면에 들어갈 때, 설정에서). first면 건너뛰기 버튼 */
export function OhpRmSheet({ first, onClose }: { first?: boolean; onClose: () => void }) {
  const s = useApp()
  const u = s.settings.unit
  const th = TH.O
  const [rm, setRm] = useState(s.lifts.O.oneRM)
  const close = () => {
    if (first) skipOhpRM()
    onClose()
  }
  return (
    <Sheet onClose={close} title={first ? L('OHP 1RM을 알려주세요', 'What’s your OHP 1RM?') : L('OHP 1RM', 'OHP 1RM')} gap={20}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '40%', alignSelf: 'center' }}>
        <div style={{ height: 76, borderRadius: 14, background: th.acc, color: th.on, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
          <span style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.1 }}>OHP</span>
          <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.9 }}>{th.name}</span>
        </div>
        <Dial lift="O" value={rm} step={stepOf(s.settings.minPlate)} unit={u} onChange={setRm} />
      </div>
      <span style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--sub)', textAlign: 'center' }}>
        {first
          ? L('처음 값은 벤치 1RM의 60%예요. 나중에 설정에서도 바꿀 수 있어요.', 'We started at 60% of your bench 1RM. You can change it in Settings later.')
          : L('3대 합계와 티어에는 들어가지 않아요.', 'Not counted in your Big 3 total or tier.')}
      </span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          onClick={() => {
            setOhpRM(rm)
            onClose()
          }}
          style={{ height: 56, borderRadius: 14, background: th.acc, color: th.on, fontSize: 17, fontWeight: 700 }}
        >
          {L('저장', 'Save')}
        </button>
        {first && (
          <button onClick={close} style={{ height: 48, fontSize: 15, fontWeight: 600, color: 'var(--sub)' }}>
            {L('나중에', 'Later')}
          </button>
        )}
      </div>
    </Sheet>
  )
}

/** 세션의 가장 무거운 본 세트 */
const bestOf = (x: SessionLog) =>
  x.sets.filter((r) => r.type !== 'W' && r.done).reduce<SessionLog['sets'][number] | undefined>((m, r) => (!m || r.weight > m.weight ? r : m), undefined)

const ohpSessions = (s: AppState) =>
  s.sessions.filter((x) => x.lift === 'O' && bestOf(x)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

let swipe: { x: number; y: number } | null = null

/** 프로그램 밖 OHP: 자유 기록 + 1RM 추이 (OHP 탭·홈 OHP 칸에서 들어온다) */
export function OhpFree({ go, enter, slide }: { go: Go; enter?: boolean; slide?: 'left' | 'right' }) {
  const s = useApp()
  const th = TH.O
  const u = s.settings.unit
  const p = s.lifts.O
  const [mode, setMode] = useState<'est' | 'act'>('est')
  const [range, setRange] = useState<Range>('3m')
  const [openId, setOpenId] = useState<string | null>(null)
  const [askRm, setAskRm] = useState(!s.settings.ohpRmSet)
  const [discard, setDiscard] = useState(false)
  const toggle = () => setMode(mode === 'est' ? 'act' : 'est')
  const est = latestEst(s, 'O')
  const list = ohpSessions(s)
  const last = list[0]
  const lastBest = last && bestOf(last)
  const live = s.active?.lift === 'O'

  const start = () => {
    if (live) return go({ name: 'workout' })
    if (s.active) return setDiscard(true)
    startFreeWorkout('O')
    go({ name: 'workout' })
  }

  return (
    <div
      className="screen"
      onTouchStart={(e) => (swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const st0 = swipe
        swipe = null
        if (!st0 || openId || askRm || discard) return
        const dx = e.changedTouches[0].clientX - st0.x
        const dy = e.changedTouches[0].clientY - st0.y
        // 옆으로 확실히 민 경우만: 왼쪽은 Squat, 오른쪽은 ETC
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
        go(dx < 0 ? { name: 'etc', from: 'right' } : { name: 'lift', lift: 'S', from: 'left' })
      }}
    >
      <LiftTabs cur="O" go={go} />

      <main className="scroll" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 20px 0', animation: enter ? 'liftIn 420ms cubic-bezier(0.2,0.8,0.2,1) both' : slide ? `${slide === 'right' ? 'fromRight' : 'fromLeft'} 260ms cubic-bezier(0.2,0.8,0.2,1) both` : undefined }}>
        <h1 className="num" style={{ fontSize: 21, fontWeight: 800 }}>
          {lastBest ? (
            <>
              {L('지난번', 'Last')}{' '}
              <span style={{ color: th.text }}>
                {fmt(lastBest.weight)}
                {u} × {lastBest.reps}
              </span>
            </>
          ) : (
            L('자유 기록', 'Free log')
          )}
        </h1>
        <span style={{ fontSize: 13, color: 'var(--mute)', marginTop: -4 }}>{L('지금 프로그램에는 OHP 처방이 없어서 자유롭게 기록해요.', 'Your program doesn’t prescribe OHP, so log it freely.')}</span>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>{L('1RM 추이', '1RM trend')}</h2>
            <PillToggle value={mode === 'est' ? 0 : 1} onToggle={toggle} a={L('추정', 'Est.')} b={L('실제', 'Actual')} label={L('그래프 기준 바꾸기', 'Switch chart')} />
          </div>
          <button type="button" onClick={toggle} aria-label={L('눌러서 추정과 실제 전환', 'Tap to switch estimated and actual')} style={{ display: 'block', width: '100%' }}>
            <LiftChart lift="O" pts={liftPoints(s, 'O', mode)} range={range} />
          </button>
          <RangeTabs value={range} options={['1m', '3m', '6m', '1y', 'all']} onChange={setRange} compact />
        </section>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, background: 'var(--fill2)', borderRadius: 14, padding: '6px 14px' }}>
          {(
            [
              [L('추정 1RM', 'Est. 1RM'), est],
              ['1RM', p.oneRM],
              [L('기록', 'Sessions'), null],
            ] as [string, number | null][]
          ).map(([k, v], i) => (
            <button key={k} type="button" onClick={i === 1 ? () => setAskRm(true) : undefined} style={{ display: 'flex', flexDirection: 'column', gap: 0, textAlign: 'left' }} aria-label={i === 1 ? L('OHP 1RM 바꾸기', 'Change OHP 1RM') : undefined}>
              <span style={{ fontSize: 12, color: 'var(--mute)' }}>{k}</span>
              <span className="num" style={{ fontSize: 17, fontWeight: 700 }}>
                {i === 2 ? L(`${list.length}번`, `${list.length}`) : v === null ? '–' : fmt(v)}
                {i < 2 && v !== null && <span style={{ fontSize: 13, fontWeight: 500 }}> {u}</span>}
              </span>
            </button>
          ))}
        </div>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>{L('최근 기록', 'Recent')}</h2>
          {list.length === 0 && <p style={{ fontSize: 14, color: 'var(--mute)', padding: '4px 4px 8px' }}>{L('아직 OHP 기록이 없어요.', 'No OHP sessions yet.')}</p>}
          {list.slice(0, 8).map((x) => {
            const b = bestOf(x)
            const n = x.sets.filter((r) => r.type !== 'W' && r.done).length
            return (
              <button key={x.id} onClick={() => setOpenId(x.id)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 14, background: 'var(--fill2)', textAlign: 'left' }}>
                <span className="num" style={{ width: 44, fontSize: 13, color: 'var(--mute)' }}>
                  {md(x.date)}
                </span>
                <span className="num" style={{ flex: 1, fontSize: 15, fontWeight: 700 }}>
                  {b ? `${fmt(b.weight)}${u} × ${b.reps}` : ''}
                  {b?.rpe !== undefined ? <span style={{ fontWeight: 500, color: 'var(--sub)' }}> @{rpeText(b, '')}</span> : null}
                </span>
                <span style={{ fontSize: 13, color: 'var(--mute)' }}>{setsLabel(n)}</span>
              </button>
            )
          })}
        </section>
        <div style={{ height: 16 }} />
      </main>

      <div style={{ display: 'flex', gap: 8, padding: '10px 20px var(--safe-bot)', animation: enter ? 'liftIn 420ms cubic-bezier(0.2,0.8,0.2,1) 60ms both' : undefined }}>
        <button onClick={() => go({ name: 'test', lift: 'O' })} style={{ width: 96, flexShrink: 0, height: 56, borderRadius: 14, border: `1.5px solid ${th.line}`, background: 'var(--surface)', fontSize: 16, fontWeight: 800, color: th.deep }}>
          TEST
        </button>
        <button onClick={start} style={{ flex: 1, height: 56, borderRadius: 14, background: th.acc, color: th.on, fontSize: 17, fontWeight: 700 }}>
          {live ? L('이어서 기록', 'Resume') : L('기록 시작', 'Start logging')}
        </button>
      </div>

      {openId && <DaySheet sessionId={openId} go={go} back={{ name: 'lift', lift: 'O' }} onClose={() => setOpenId(null)} />}
      {askRm && <OhpRmSheet first={!s.settings.ohpRmSet} onClose={() => setAskRm(false)} />}
      {discard && s.active && (
        <Confirm
          lift={s.active.lift}
          eyebrow={`${TH[s.active.lift].name} · ${L('기록 중', 'In progress')}`}
          title={L('진행 중인 기록이 있어요', 'A workout is in progress')}
          rows={[[L('완료한 세트', 'Sets done'), setsLabel(s.active.sets.filter((r) => r.done).length)]]}
          cta={L('지우고 새로 시작', 'Discard and start')}
          onCancel={() => setDiscard(false)}
          onOk={() => {
            cancelWorkout()
            setDiscard(false)
            startFreeWorkout('O')
            go({ name: 'workout' })
          }}
        />
      )}
    </div>
  )
}
