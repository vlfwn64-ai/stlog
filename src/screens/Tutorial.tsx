import { L } from '../i18n'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { TH } from '../theme'
import { KIND_COLOR, kindName } from './Notices'

const steps = (): [string, string][] => [
  [L('프로그램', 'Your program'), L('오늘 할 웜업·탑세트·백오프 무게를 알려줘요. 세트가 끝나면 RPE만 고르면 다음 무게는 앱이 정해요. 프로그램은 메뉴에서 언제든 바꿀 수 있어요.', 'See today’s warm-up, top set and back-off weights. Pick an RPE after each set and the app sets your next weights. Change programs anytime in Menu.')],
  [L('아래 탭', 'Tabs'), L('친구 · 성장 · 홈 · 기록 · 메뉴. 훈련은 가운데 홈에서 시작해요.', 'Friends · Growth · Home · Log · Menu. Start workouts from Home in the middle.')],
  [L('기록 중', 'Logging'), L('W 웜업, T 탑세트, B 백오프. 무게·횟수는 눌러서 고치고, 완료를 누르면 RPE를 골라요. 바벨에 꽂을 원판도 보여줘요. 컨디션이 안 좋으면 디로드, 한계를 보고 싶으면 TEST.', 'W warm-up, T top set, B back-off. Tap weight or reps to edit, tap done to pick RPE. Plates to load are shown too. Feeling off? Deload. Want your max? TEST.')],
  [L('자유 훈련', 'Free training'), L('3대 말고 하고 싶은 종목을 여러 개 골라 순서대로 해요. 로비와 기록 화면은 자유롭게 오가고, 머신 회사를 적으면 그 머신 무게를 불러와요.', 'Pick several extra exercises and do them in order. Move freely between the lobby and logging. Enter the machine brand to recall weights on that machine.')],
  [L('알림', 'Notices'), L('오른쪽 위 종을 누르면 업데이트와 공지를 볼 수 있어요.', 'Tap the bell at top right to see updates and notices.')],
]

const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface)', borderRadius: 12, padding: '8px 12px' }
const chip = (bg: string, fg: string): CSSProperties => ({ width: 28, height: 28, borderRadius: 7, background: bg, color: fg, fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' })
const box = (bg: string, fg: string, line?: string): CSSProperties => ({ width: 40, height: 40, borderRadius: 9, background: bg, color: fg, boxShadow: line ? `inset 0 0 0 1.5px ${line}` : undefined, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.05 })

function Picture({ i }: { i: number }) {
  const b = TH.B
  if (i === 0)
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ ...row, padding: '12px 14px', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 15, fontWeight: 700 }}>ST LOG {L('기본', 'Base')}</span>
          <span style={{ fontSize: 13, fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: 'var(--ink)', color: 'var(--onInk)' }}>{L('중급', 'Inter.')}</span>
        </div>
        {[
          [L('탑세트', 'Top set'), '115kg × 3'],
          [L('백오프', 'Back-off'), '95kg × 6 × 3'],
        ].map(([k, v]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: 'var(--sub)', background: 'var(--surface)', borderRadius: 12, padding: '12px 14px' }}>
            <span>{k}</span>
            <span style={{ fontWeight: 700, color: 'var(--ink)' }}>{v}</span>
          </div>
        ))}
        <div style={{ height: 52, borderRadius: 14, background: b.acc, color: b.on, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 700 }}>{L('훈련 시작', 'Start workout')}</div>
      </div>
    )
  if (i === 1) {
    const tabs: [string, string][] = [
      [L('친구', 'Friends'), L('티어·이번 주 비교', 'Tier · this week')],
      [L('성장', 'Growth'), L('1RM·티어·체중', '1RM · tier · weight')],
      [L('홈', 'Home'), L('오늘 훈련 시작', 'Start today')],
      [L('기록', 'Log'), L('달력·고치기', 'Calendar · edit')],
      [L('메뉴', 'Menu'), L('프로그램·원판·단위', 'Program · plates · unit')],
    ]
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {tabs.map(([k, v], n) => (
          <div key={k} style={{ ...row, padding: '10px 14px', background: n === 2 ? 'var(--ink)' : 'var(--surface)', color: n === 2 ? 'var(--onInk)' : 'var(--ink)' }}>
            <span style={{ width: 44, fontSize: 15, fontWeight: 700 }}>{k}</span>
            <span style={{ fontSize: 14, fontWeight: 600, opacity: 0.8 }}>{v}</span>
          </div>
        ))}
      </div>
    )
  }
  if (i === 2)
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={row}>
          <span style={chip('var(--fill)', 'var(--sub)')}>W</span>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>{L('웜업 5세트 완료', 'Warm-up · 5 sets done')}</span>
        </div>
        <div style={row}>
          <span style={chip(b.acc, b.on)}>T</span>
          <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>115kg × 3</span>
          <span style={{ width: 28, height: 28, borderRadius: 14, background: b.acc, color: b.on, fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>9</span>
        </div>
        <div style={{ ...row, justifyContent: 'center', gap: 3, padding: '12px' }}>
          <span style={{ width: 70, height: 6, borderRadius: 3, background: '#B0B8C1' }} />
          {[
            ['#D63B3B', 25, 64],
            ['#2F6FDB', 20, 56],
            ['#3FA34D', 10, 40],
          ].map(([c, n, h]) => (
            <span key={n} className="num" style={{ width: 24, height: h as number, borderRadius: 4, background: c as string, color: '#fff', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {n}
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ flex: 1, height: 44, borderRadius: 12, border: '1px solid var(--line2)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: 'var(--ink2)' }}>{L('디로드', 'Deload')}</div>
          <div style={{ flex: 1, height: 44, borderRadius: 12, border: `1.5px solid ${b.line}`, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: b.deep }}>TEST</div>
        </div>
      </div>
    )
  if (i === 3) {
    const ex: [string, string, number][] = [
      [L('랫풀다운', 'Lat pulldown'), '2/4', 2],
      [L('레그 컬', 'Leg curl'), '0/3', 0],
    ]
    return (
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {ex.map(([k, v, done], n) => (
          <div key={k} style={{ ...row, flexDirection: 'column', alignItems: 'stretch', gap: 8, padding: '12px 14px' }}>
            <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700 }}>
              <span>
                {k} {n === 0 && <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--sub)' }}>Panatta</span>}
              </span>
              <span className="num" style={{ color: 'var(--sub)' }}>{v} ›</span>
            </span>
            <span style={{ display: 'flex', gap: 5 }}>
              {Array.from({ length: n === 0 ? 4 : 3 }, (_, k2) => (
                <span key={k2} className="num" style={k2 < done ? box(b.acc, b.on) : box('var(--surface)', 'var(--mute)', 'var(--line2)')}>
                  <b style={{ fontSize: 13 }}>55</b>
                  <span style={{ fontSize: 11 }}>×10</span>
                </span>
              ))}
            </span>
          </div>
        ))}
        <div style={{ height: 44, borderRadius: 12, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: 'var(--blue, #3182F6)' }}>+ {L('종목 추가', 'Add exercise')}</div>
      </div>
    )
  }
  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ alignSelf: 'flex-end', position: 'relative', width: 52, height: 52, borderRadius: 16, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#191F28" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
        <span style={{ position: 'absolute', top: 12, right: 13, width: 8, height: 8, borderRadius: 4, background: '#F04452' }} />
      </div>
      {(['update', 'notice'] as const).map((k) => (
        <div key={k} style={{ ...row, flexDirection: 'column', alignItems: 'flex-start', gap: 6, padding: '12px 14px' }}>
          <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 8px', borderRadius: 6, background: KIND_COLOR[k].bg, color: KIND_COLOR[k].fg }}>{kindName(k)}</span>
          <span style={{ fontSize: 15, fontWeight: 700 }}>{k === 'update' ? L('원판 계산이 생겼어요', 'Plate calculator added') : L('점검 안내', 'Maintenance')}</span>
        </div>
      ))}
    </div>
  )
}

export default function Tutorial({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  const STEPS = steps()
  const last = i === STEPS.length - 1
  return (
    <div className="screen">
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 12px 0 20px' }}>
        <span className="num" style={{ fontSize: 15, fontWeight: 700, color: 'var(--sub)' }}>
          {L('사용법', 'How to')} {i + 1} / {STEPS.length}
        </span>
        <button onClick={onDone} style={{ height: 44, padding: '0 8px', fontSize: 15, fontWeight: 600, color: 'var(--sub)' }}>
          {L('건너뛰기', 'Skip')}
        </button>
      </header>
      <main className="scroll" style={{ display: 'flex', flexDirection: 'column', gap: 24, padding: '16px 20px 0' }}>
        <div key={i} style={{ height: 300, flexShrink: 0, borderRadius: 24, background: 'var(--fill2)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, animation: 'fadeIn 220ms ease' }}>
          <Picture i={i} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>{STEPS[i][0]}</h1>
          <p style={{ fontSize: 15, lineHeight: 1.65, color: 'var(--sub)' }}>{STEPS[i][1]}</p>
        </div>
      </main>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, padding: '12px 20px var(--safe-bot)' }}>
        <div style={{ display: 'flex', gap: 6 }} aria-hidden="true">
          {STEPS.map((_, k) => (
            <span key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, background: k === i ? 'var(--ink)' : 'var(--line2)', transition: 'width 200ms ease' }} />
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, width: '100%' }}>
          {i > 0 && (
            <button onClick={() => setI(i - 1)} style={{ width: 96, height: 56, borderRadius: 14, border: '1px solid var(--line)', background: 'var(--surface)', fontSize: 15, fontWeight: 700, color: 'var(--ink2)' }}>
              {L('이전', 'Back')}
            </button>
          )}
          <button onClick={() => (last ? onDone() : setI(i + 1))} style={{ flex: 1, height: 56, borderRadius: 14, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 17, fontWeight: 700 }}>
            {last ? L('시작하기', 'Get started') : L('다음', 'Next')}
          </button>
        </div>
      </div>
    </div>
  )
}
