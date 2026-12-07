import { describe, expect, it } from 'vitest'
import { WEEK, todaySlot } from './week'

const ses = (dates: string[], program = 'ss') => dates.map((date) => ({ date, program }))

describe('요일 템플릿', () => {
  it('훈련한 날 수로 다음 날, 오늘 했으면 오늘 날', () => {
    expect(todaySlot([], 'ss', 0, '2026-12-07').slot.name()).toBe(WEEK.ss[0].name())
    expect(todaySlot(ses(['2026-12-01', '2026-12-01']), 'ss', 0, '2026-12-07').i).toBe(1)
    expect(todaySlot(ses(['2026-12-01', '2026-12-07']), 'ss', 0, '2026-12-07')).toMatchObject({ i: 1, started: true })
    expect(todaySlot(ses(['2026-12-01', '2026-12-03', '2026-12-05']), 'texas', 0, '2026-12-07').i).toBe(0) // 다른 프로그램 기록은 안 셈
    expect(todaySlot(ses(['2026-12-01', '2026-12-03'], 'gzclp'), 'gzclp', 3, '2026-12-07').i).toBe(1) // 다음 날로 3번
    expect(todaySlot([{ date: '2026-12-01', program: 'ss', free: true }], 'ss', 0, '2026-12-07').i).toBe(0) // 자유 기록은 안 셈
  })
})

import type { LiftKey, LiftProgress } from './program'
import { alignLifts } from './week'
import { programOf } from './programs'

/** 템플릿대로 날마다 그 날 종목을 하고, 종목마다 그 날 처방 종류를 모은다 */
function run(prog: 'texas' | 'rts', days: number, kindOf: (p: LiftProgress) => string) {
  const pr = programOf(prog)
  let lifts = Object.fromEntries((['S', 'B', 'D', 'O'] as LiftKey[]).map((k) => [k, pr.init(k, 100, 2.5)])) as Record<LiftKey, LiftProgress>
  const sessions: { date: string; program: string; lift: LiftKey }[] = []
  const seen: Record<string, string[]> = { S: [], B: [], D: [], O: [] }
  for (let n = 0; n < days; n++) {
    const date = `2026-01-${String(n + 1).padStart(2, '0')}`
    lifts = alignLifts(lifts, sessions, prog, 0, date, 2.5)
    for (const k of WEEK[prog][n % WEEK[prog].length].lifts) {
      seen[k].push(kindOf(lifts[k]))
      const done = pr.sets(k, lifts[k], 2.5).map((x) => ({ ...x, done: true, rpe: 8 as const }))
      lifts = { ...lifts, [k]: pr.after(k, lifts[k], done, 2.5).next }
      sessions.push({ date, program: prog, lift: k })
      lifts = alignLifts(lifts, sessions, prog, 0, date, 2.5)
    }
  }
  return seen
}

describe('Texas·RTS 처방을 날에 맞춤', () => {
  it('Texas: 벤치·OHP는 주마다 번갈아 볼륨 → 강도 → 회복', () => {
    const seen = run('texas', 6, (p) => String(p.stage))
    expect(seen.S).toEqual(['1', '2', '3', '1', '2', '3'])
    expect(seen.B).toEqual(['1', '3', '2'])
    expect(seen.O).toEqual(['2', '1', '3'])
  })
  it('RTS: 데드는 파워일 없이 볼륨 · 근력만', () => {
    const day = (p: LiftProgress) => `${p.stage}:${(p.count ?? 0) % 3}`
    const seen = run('rts', 6, day)
    expect(seen.S).toEqual(['1:0', '1:1', '1:2', '1:0', '1:1', '1:2'])
    expect(seen.D).toEqual(['1:0', '1:2', '1:0', '1:2'])
  })
})

it('RTS: 데드도 스쿼트와 같은 주에 다음 블록으로', () => {
  const seen = run('rts', 9, (p) => String(p.stage))
  expect(seen.S.slice(6)).toEqual(['2', '2', '2'])
  expect(seen.D.slice(4)).toEqual(['2', '2'])
})

import { planDates } from './week'
it('계획: 훈련 요일마다 다음 날, 오늘 했으면 내일부터', () => {
  // 2026-12-07 월요일, 기록 없음 → 월 A · 수 B · 금 A
  const p = planDates([], 'ss', 0, '2026-12-07', '2026-12-13')
  expect([...p.entries()]).toEqual([
    ['2026-12-07', ['S', 'B', 'D']],
    ['2026-12-09', ['S', 'O']],
    ['2026-12-11', ['S', 'B', 'D']],
  ])
  // 오늘 A날을 했으면 수요일부터 B날
  const q = planDates([{ date: '2026-12-07', program: 'ss' }], 'ss', 0, '2026-12-07', '2026-12-10')
  expect([...q.entries()]).toEqual([['2026-12-09', ['S', 'O']]])
  // 다음 날로 1번 → 첫 계획이 B날
  expect(planDates([], 'ss', 1, '2026-12-07', '2026-12-07').get('2026-12-07')).toEqual(['S', 'O'])
})

it('계획: 직접 정한 훈련 요일 (화·목)', () => {
  const p = planDates([], 'ss', 0, '2026-12-07', '2026-12-13', [2, 4])
  expect([...p.keys()]).toEqual(['2026-12-08', '2026-12-10'])
})

import { customSlot, shiftFor, weekOf } from './week'
describe('내 주간 표', () => {
  // 월 S·B, 수 D, 금 S·O, 나머지는 비워 둠 (모든 종목 열림)
  const W = [[], ['S', 'B'], [], ['D'], [], ['S', 'O'], []] as ('S' | 'B' | 'D' | 'O')[][]
  it('요일마다 그 종목, 비워 둔 요일은 종목 없음(모두 열림)', () => {
    expect(customSlot(W, '2026-12-07', false).slot.lifts).toEqual(['S', 'B']) // 월
    expect(customSlot(W, '2026-12-08', false)).toMatchObject({ i: 2, slot: { lifts: [] } }) // 화: 비어 있어도 다음 요일로 안 건너뜀
    const p = planDates([], 'ss', 0, '2026-12-07', '2026-12-13', undefined, W)
    expect([...p.entries()]).toEqual([['2026-12-07', ['S', 'B']], ['2026-12-09', ['D']], ['2026-12-11', ['S', 'O']]])
  })
  it('계획에 없는 날 미리 한 종목은 그 주 다음 계획에서 빠짐', () => {
    // 월요일에 D를 미리 함 → 수요일 D 빠짐 (수요일은 비어서 계획 없음)
    const done = [{ date: '2026-12-07', program: 'ss', lift: 'D' as const }]
    const p = planDates(done, 'ss', 0, '2026-12-07', '2026-12-20', undefined, W)
    expect(p.has('2026-12-09')).toBe(false)
    expect(p.get('2026-12-16')).toEqual(['D']) // 다음 주는 그대로
    // 비워 둔 화요일에 한 건 아무것도 안 뺌
    const q = planDates([{ date: '2026-12-08', program: 'ss', lift: 'D' as const }], 'ss', 0, '2026-12-08', '2026-12-13', undefined, W)
    expect(q.get('2026-12-09')).toEqual(['D'])
    // 토요일에 S를 해도 다음 주 월요일 S는 그대로
    const r = planDates([{ date: '2026-12-12', program: 'ss', lift: 'S' as const }], 'ss', 0, '2026-12-12', '2026-12-20', undefined, W)
    expect(r.get('2026-12-14')).toEqual(['S', 'B'])
  })
  it('템플릿으로 한 주 시작 표', () => {
    expect(weekOf([], 'ss', 0, '2026-12-07')).toEqual([[], ['S', 'B', 'D'], [], ['S', 'O'], [], ['S', 'B', 'D'], []])
  })
})

import { contentAt } from './week'
it('내 주간 표도 다음 날로: 비워 둔 요일도 한 칸으로 세고 계획이 한 칸씩 밀림', () => {
  const W = [[], ['S', 'B'], [], ['D'], [], ['S', 'O'], []] as ('S' | 'B' | 'D' | 'O')[][]
  expect(contentAt(W, 1, 1)).toEqual([]) // 월 → 화(빈 날)
  expect(contentAt(W, 1, 2)).toEqual(['D']) // 월 → 수
  expect(contentAt(W, 6, 2)).toEqual(['S', 'B']) // 토 → 월 (주 넘어감)
  expect(customSlot(W, '2026-12-07', false, 1).slot.lifts).toEqual([])
  const s = customSlot(W, '2026-12-07', false, 2)
  expect(s.slot.lifts).toEqual(['D'])
  expect(s.slot.name()).toBe('수요일')
  const p = planDates([], 'ss', 2, '2026-12-07', '2026-12-11', undefined, W)
  expect([...p.entries()]).toEqual([['2026-12-07', ['D']], ['2026-12-09', ['S', 'O']]])
})

it('템플릿: 오늘 날에 없는 종목을 하면 그 종목이 있는 날로', () => {
  expect(shiftFor('ss', 1, 'D')).toBe(1) // B날에 데드 → A날
  expect(shiftFor('ss', 0, 'D')).toBe(0)
  expect(shiftFor('stlog', 0, 'O')).toBe(0) // 어느 날에도 없으면 그대로
  expect(shiftFor('531', 0, 'S')).toBe(3)
})

