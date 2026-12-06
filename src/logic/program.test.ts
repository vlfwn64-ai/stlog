import { describe, expect, it } from 'vitest'
import {
  advanceStage,
  attemptWeight,
  newCycle,
  backoffDelta,
  deloadSets,
  e1rm,
  pctAt,
  firstAttempt,
  nextAfterSession,
  roundDown,
  stagePrescription,
  testResult,
  topDelta,
  warmups,
} from './program'

describe('처방', () => {
  it('S 단위 내림', () => {
    expect(roundDown(117.6, 5)).toBe(115)
    expect(roundDown(100, 2.5)).toBe(100)
    expect(roundDown(101.9, 2.5)).toBe(100)
  })
  it('1단계: 탑 84%, 백오프 69%', () => {
    expect(stagePrescription(140, 1, 5)).toEqual({ top: 115, backoff: 95 })
  })
  it('3단계: 탑 92%, 백오프 77%', () => {
    expect(stagePrescription(140, 3, 5)).toEqual({ top: 125, backoff: 105 })
  })
})

describe('RPE 조정', () => {
  it('탑세트: ≤8 +S, 9 유지, 9.5·10·실패 −S', () => {
    expect([6, 7, 8, 9, 9.5, 10, 'fail'].map((r) => topDelta(r as never))).toEqual([1, 1, 1, 0, -1, -1, -1])
  })
  it('백오프: ≤8 +S, 9 이상 유지, 실패 −S', () => {
    expect([8, 9, 9.5, 10, 'fail'].map((r) => backoffDelta(r as never))).toEqual([1, 0, 0, 0, -1])
  })
})

describe('추정 1RM', () => {
  it('115×3 @9 → 115 ÷ 89.2% (RPE 표 4회)', () => {
    expect(e1rm(115, 3, 9)).toBe(129)
  })
  it('1회 @10은 그 무게 그대로 (1RM보다 크게 나오지 않음)', () => {
    expect(e1rm(100, 1, 10)).toBe(100)
    expect(e1rm(180, 1, 10)).toBe(180)
  })
  it('RPE 9.5는 표 사이 값으로', () => {
    // 1회 @9.5 → 총 1.5회 → (100% + 95.5%)/2 = 97.75%
    expect(e1rm(100, 1, 9.5)).toBe(102.5)
    expect(pctAt(1.5)).toBeCloseTo(0.9775, 4)
  })
  it('모름·0회·15회 초과는 계산하지 않음', () => {
    expect(e1rm(100, 3, 'skip')).toBeNull()
    expect(e1rm(100, 0, 10)).toBeNull()
    expect(e1rm(60, 16, 10)).toBeNull()
    expect(e1rm(60, 15, 10)).not.toBeNull()
  })
  it('횟수가 늘수록 비율이 계속 줄어든다 (12회 뒤로도 이어짐)', () => {
    for (let n = 1; n < 20; n += 0.5) expect(pctAt(n + 0.5)).toBeLessThan(pctAt(n))
  })
  it('실패는 제외', () => {
    expect(e1rm(115, 3, 'fail')).toBeNull()
  })
})

describe('웜업', () => {
  it('벤치 115 (2단계)', () => {
    expect(warmups(115, { lift: 'B', step: 5, bar: 20, unit: 'kg', heavy: false })).toEqual([
      { weight: 20, reps: 10 },
      { weight: 40, reps: 5 },
      { weight: 60, reps: 3 },
      { weight: 85, reps: 2 },
      { weight: 100, reps: 1 },
    ])
  })
  it('데드는 60kg×5로 시작, 40% 생략, 3단계면 92% 추가', () => {
    expect(warmups(180, { lift: 'D', step: 5, bar: 20, unit: 'kg', heavy: true })).toEqual([
      { weight: 60, reps: 5 },
      { weight: 100, reps: 3 },
      { weight: 135, reps: 2 },
      { weight: 155, reps: 1 },
      { weight: 165, reps: 1 },
    ])
  })
  it('초반 웜업은 원판 끼우기 편한 무게 (한쪽 5 단위)', () => {
    const w = warmups(110, { lift: 'S', step: 2.5, bar: 20, unit: 'kg', heavy: false })
    // 40% 44 → 40, 60% 66 → 60 (65·62.5 대신)
    expect(w.slice(1, 3).map((s) => s.weight)).toEqual([40, 60])
    // 뒤쪽은 그대로 S 단위
    expect(w.slice(3).map((s) => s.weight)).toEqual([82.5, 92.5])
  })
  it('가벼운 무게는 겹치는 단계 생략', () => {
    const w = warmups(40, { lift: 'B', step: 5, bar: 20, unit: 'kg', heavy: false })
    expect(w.map((s) => s.weight)).toEqual([20, 30, 35])
  })
  it('75%부터는 가장 가까운 단위로 (170 데드: 85%=144.5 → 145)', () => {
    const w = warmups(170, { lift: 'D', step: 5, bar: 20, unit: 'kg', heavy: false })
    expect(w.slice(-2).map((s) => s.weight)).toEqual([130, 145])
  })
})

describe('세션 후 다음 처방', () => {
  const base = { oneRM: 140, stage: 2 as const, top: 125, backoff: 105, stall: 0 }
  it('탑 RPE 8 → +S, 백오프 9 → 유지', () => {
    const r = nextAfterSession(base, { topWeight: 125, topRpe: 8, boWeight: 105, boRpe: 9 }, 5)
    expect(r.next.top).toBe(130)
    expect(r.next.backoff).toBe(105)
    expect(r.next.stall).toBe(0)
    expect(r.advanced).toBe(false)
  })
  it('증량 없는 세션 2번 연속 → 다음 단계', () => {
    const r1 = nextAfterSession(base, { topWeight: 125, topRpe: 9, boWeight: 105, boRpe: 9 }, 5)
    expect(r1.next.stall).toBe(1)
    const r2 = nextAfterSession(r1.next, { topWeight: 125, topRpe: 10, boWeight: 105, boRpe: 9 }, 5)
    expect(r2.advanced).toBe(true)
    expect(r2.next.stage).toBe(3)
    expect(r2.next.top).toBe(125) // 140×0.92 = 128.8 → 125
  })
  it('3단계 다음은 테스트', () => {
    expect(advanceStage({ ...base, stage: 3 }, 5).stage).toBe(4)
  })
})

describe('테스트·디로드', () => {
  it('1차 시도 = 90%', () => {
    expect(firstAttempt(140, 5)).toBe(125)
  })
  it('시도: 90% → 1RM − S → PR(1RM + S) → +S (데드 200: 180 → 195 → 205 → 210)', () => {
    expect(attemptWeight(200, 5, 0, null)).toBe(180)
    expect(attemptWeight(200, 5, 1, 180)).toBe(195)
    expect(attemptWeight(200, 5, 2, 195)).toBe(205)
    expect(attemptWeight(200, 5, 3, 205)).toBe(210)
    // 1RM이 원판 단위에 안 맞으면 단위로 내려서 (202.5 → 195, PR 205)
    expect(attemptWeight(202.5, 5, 1, 180)).toBe(195)
    expect(attemptWeight(202.5, 5, 2, 195)).toBe(205)
    // 지난 성공보다 가볍게는 안 준다 (1RM이 작을 때)
    expect(attemptWeight(40, 5, 1, 35)).toBe(40)
  })
  it('최고 성공 중량, 낮으면 기존 유지', () => {
    expect(testResult(140, [{ weight: 135, ok: true }, { weight: 145, ok: true }, { weight: 150, ok: false }])).toBe(145)
    expect(testResult(140, [{ weight: 135, ok: true }, { weight: 140, ok: false }])).toBe(140)
  })
  it('디로드 65%, 데드는 2세트', () => {
    expect(deloadSets('B', 140, 5)).toEqual(Array(3).fill({ weight: 90, reps: 5 }))
    expect(deloadSets('D', 200, 5)).toHaveLength(2)
  })
})

describe('근비대 블록 (0단계)', () => {
  it('새 사이클은 근비대부터: 탑 70%, 백오프 62%', () => {
    expect(newCycle(180, 5)).toMatchObject({ stage: 0, top: 125, backoff: 125, count: 0 })
  })
  it('RPE 7 이하 +S, 8 유지, 9 이상 −S / 백오프 7 이하 +S', () => {
    expect([6, 7, 8, 9, 9.5, 'fail'].map((r) => topDelta(r as never, true))).toEqual([1, 1, 0, -1, -1, -1])
    expect([7, 8, 9, 'fail'].map((r) => backoffDelta(r as never, true))).toEqual([1, 0, 0, -1])
  })
  it('RPE 8 유지는 정체로 안 세고, 정한 세션 수(기본 4)가 차면 1단계로', () => {
    let p = newCycle(180, 5)
    for (let i = 0; i < 3; i++) {
      const r = nextAfterSession(p, { topWeight: p.top, topRpe: 8, boWeight: p.top, boRpe: 9 }, 5)
      expect(r.advanced).toBe(false)
      p = r.next
    }
    const r = nextAfterSession(p, { topWeight: p.top, topRpe: 8, boWeight: p.top, boRpe: 9 }, 5)
    expect(r.advanced).toBe(true)
    expect(r.next).toMatchObject({ stage: 1, top: 150, backoff: 120, stall: 0, count: 0 })
  })
  it('세션 수는 설정(6)대로, 마지막 세션 RPE와 상관없이 같은 규칙', () => {
    let p = newCycle(180, 5)
    for (let i = 0; i < 5; i++) {
      const r = nextAfterSession(p, { topWeight: p.top, topRpe: 7, boWeight: p.top, boRpe: 9 }, 5, 6)
      expect(r.advanced).toBe(false)
      p = r.next
    }
    expect(nextAfterSession(p, { topWeight: p.top, topRpe: 9, boWeight: p.top, boRpe: 9 }, 5, 6).advanced).toBe(true)
  })
  it('이미 1단계인 사이클은 그대로 (근비대로 안 돌아감)', () => {
    const p = { oneRM: 200, stage: 1 as const, stall: 1, top: 170, backoff: 145 }
    const r = nextAfterSession(p, { topWeight: 170, topRpe: 9, boWeight: 145, boRpe: 8 }, 5)
    expect(r.next).toMatchObject({ stage: 2, top: 175, backoff: 145 })
  })
})
