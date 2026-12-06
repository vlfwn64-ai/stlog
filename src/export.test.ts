import { expect, test } from 'vitest'
import { toCsv } from './export'
import type { AppState } from './store'

test('완료한 세트만 날짜순으로, 쉼표는 따옴표로', () => {
  const set = (weight: number, done: boolean) => ({ id: 'x', type: 'N' as const, weight, reps: 5, done, gear: [] })
  const s = {
    settings: { unit: 'kg' },
    sessions: [{ id: 'a', date: '2026-02-01', lift: 'B', stage: 0, deload: false, e1rm: null, sets: [set(100, true), set(105, false)] }],
    etcLogs: [{ id: 'b', date: '2026-01-01', start: 0, end: 0, items: [{ ex: { id: 'r', ko: '로우, 바벨', en: 'Row', mus: [], sec: [] }, unit: 'lb', sets: [set(60, true)] }] }],
  } as unknown as AppState
  const lines = toCsv(s).split('\n')
  expect(lines).toHaveLength(3)
  expect(lines[1]).toBe('2026-01-01,"로우, 바벨",1,일반,60,lb,5,,')
  expect(lines[2]).toBe('2026-02-01,벤치프레스,1,일반,100,kg,5,,')
})
