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
