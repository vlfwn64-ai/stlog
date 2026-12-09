import { describe, expect, it } from 'vitest'
import type { LiftProgress } from './program'
import type { DoneSet } from './programs'
import { pctAt, warmups } from './program'
import { PROGRAMS, atTest, byLevel, normProgram, programOf, recalcE1rm, recommendLevel, roughE1rm, sessionE1rm, volumeSets, withMain } from './programs'

const S = 5
const made = (sets: { type: DoneSet['type']; weight: number; reps: number }[], extra: Partial<DoneSet> = {}): DoneSet[] =>
  sets.map((x) => ({ ...x, done: true, goal: x.reps, ...extra }))

describe('추천 수준', () => {
  it('남성 3.5·5배, 여성 2.5·3.75배', () => {
    expect(recommendLevel(250, 80, 'm')).toBe(0)
    expect(recommendLevel(340, 80, 'm')).toBe(1)
    expect(recommendLevel(420, 80, 'm')).toBe(2)
    expect(recommendLevel(150, 60, 'f')).toBe(1)
    expect(recommendLevel(140, 60, 'f')).toBe(0)
  })
})

describe('프로그램 목록', () => {
  it('자유 기록: 지난번 가장 무거운 본세트 무게를 기억', () => {
    const pr = programOf('free')
    const p = pr.init('S', 100, 2.5)
    expect(pr.sets('S', p, 2.5).map((x) => `${x.weight}x${x.reps}`)).toEqual(['70x5', '70x5', '70x5'])
    const r = pr.after('S', p, [{ type: 'N', weight: 80, reps: 3, done: true }, { type: 'N', weight: 90, reps: 1, done: true }, { type: 'N', weight: 100, reps: 1, done: false }], 2.5)
    expect(r.next.top).toBe(90)
  })
  it('초급 3 · 중급 4 · 고급 3, 수준마다 추천 하나', () => {
    expect(PROGRAMS).toHaveLength(11) // + 자유 기록 (수준 목록에는 없음)
    expect([0, 1, 2].map((lv) => byLevel(lv as 0 | 1 | 2).length)).toEqual([3, 4, 3])
    for (const lv of [0, 1, 2] as const) expect(byLevel(lv).filter((x) => x.rec)).toHaveLength(1)
  })
  it('예전 id는 새 프로그램으로', () => {
    expect(programOf('rpe1').id).toBe('rts')
    expect(programOf('block6').id).toBe('candito')
    expect(normProgram('nope')).toBeUndefined()
    expect(programOf(undefined).id).toBe('stlog')
  })
  it('모든 프로그램·종목·줄에서 처방이 나온다', () => {
    for (const pr of PROGRAMS)
      for (const lift of ['S', 'B', 'D'] as const) {
        let p = withMain(pr, lift, pr.init(lift, 150, 2.5), 2.5)
        for (let i = 0; i < 30 && !atTest(pr, p); i++) {
          const sets = pr.sets(lift, p, 2.5)
          expect(sets.length).toBeGreaterThan(0)
          for (const x of sets) expect(x.weight).toBeGreaterThan(0)
          p = withMain(pr, lift, pr.after(lift, p, made(sets, { rpe: 8 }), 2.5).next, 2.5)
        }
      }
  })
})

describe('StrongLifts 5×5', () => {
  const pr = programOf('linear')
  it('1RM의 70%에서 시작, 성공하면 스쿼트·벤치 +S, 데드 +2S', () => {
    const p = pr.init('B', 100, S)
    expect(p.top).toBe(70)
    const sets = pr.sets('B', p, S)
    expect(sets).toHaveLength(5)
    const r = pr.after('B', p, made(sets), S)
    expect(r.next.top).toBe(75)
    const q = pr.init('S', 100, S)
    expect(pr.after('S', q, made(pr.sets('S', q, S)), S).next.top).toBe(75)
    const d = pr.init('D', 100, S)
    expect(pr.sets('D', d, S)).toHaveLength(1)
    expect(pr.after('D', d, made(pr.sets('D', d, S)), S).next.top).toBe(80)
  })
  it('3번 실패하면 10% 내림', () => {
    let p = pr.init('B', 100, S)
    const fail = made(pr.sets('B', p, S)).map((x, i) => (i === 4 ? { ...x, reps: 3 } : x))
    p = pr.after('B', p, fail, S).next
    p = pr.after('B', p, fail, S).next
    expect(p.top).toBe(70)
    p = pr.after('B', p, fail, S).next
    expect(p.top).toBe(60)
  })
  it('보조세트는 혼자 든 개수로 판정 (도움받아 채운 5개는 성공이 아님)', () => {
    const p = pr.init('B', 100, S)
    const spotted = made(pr.sets('B', p, S)).map((x, i) => (i === 4 ? { ...x, type: 'S' as const, got: 3 } : x))
    expect(pr.after('B', p, spotted, S).next.top).toBe(70)
    expect(roughE1rm([{ type: 'S', weight: 100, reps: 8, got: 1, done: true }])).toBe(100)
  })
})

describe('Starting Strength', () => {
  it('3×5, 데드 1×5, 75%에서 시작', () => {
    const pr = programOf('ss')
    const p = pr.init('S', 100, S)
    expect(p.top).toBe(75)
    expect(pr.sets('S', p, S)).toHaveLength(3)
    expect(pr.sets('D', pr.init('D', 100, S), S)).toHaveLength(1)
  })
})

describe('GZCLP', () => {
  const pr = programOf('gzclp')
  it('실패하면 같은 무게로 6×2, 10×1, 그다음 테스트', () => {
    let p = pr.init('B', 100, S)
    expect(pr.sets('B', p, S).map((x) => x.type).join('')).toBe('TTTTA')
    const fail = (q: typeof p) => made(pr.sets('B', q, S)).map((x) => (x.type === 'A' ? { ...x, reps: 0 } : x))
    p = pr.after('B', p, fail(p), S).next
    expect(p.stage).toBe(2)
    expect(pr.sets('B', p, S)).toHaveLength(6)
    p = pr.after('B', p, fail(p), S).next
    expect(p.stage).toBe(3)
    p = pr.after('B', p, fail(p), S).next
    expect(atTest(pr, p)).toBe(true)
  })
})

describe('Wendler 5/3/1', () => {
  const pr = programOf('531')
  it('TM 90%, 주차별 세트, 4주 뒤 TM 증가와 새 사이클', () => {
    let p = withMain(pr, 'B', pr.init('B', 125, 2.5), 2.5)
    expect(p.tm).toBe(112.5)
    const w1 = pr.sets('B', p, 2.5)
    expect(w1.slice(0, 3).map((x) => x.weight)).toEqual([72.5, 82.5, 95])
    expect(w1[2].type).toBe('A')
    expect(w1.filter((x) => x.type === 'B')).toHaveLength(5)
    expect(p.top).toBe(95)
    for (let wk = 1; wk <= 3; wk++) {
      const r = pr.after('B', p, made(pr.sets('B', p, 2.5)), 2.5)
      expect(r.advanced).toBe(true)
      p = r.next
    }
    expect(p.stage).toBe(4)
    const r = pr.after('B', p, made(pr.sets('B', p, 2.5)), 2.5)
    expect(r.newCycle).toBe(true)
    expect(r.next.stage).toBe(1)
    expect(r.next.tm).toBe(115)
  })
  it('3주차 암렙을 못 하면 TM 10% 내림', () => {
    let p: LiftProgress = { ...pr.init('S', 200, 5), stage: 3 }
    p = pr.after('S', p, made(pr.sets('S', p, 5)).map((x) => (x.type === 'A' ? { ...x, done: false } : x)), 5).next
    const r = pr.after('S', p, made(pr.sets('S', p, 5)), 5)
    expect(r.next.tm).toBe(160)
  })
})

describe('Texas Method', () => {
  const pr = programOf('texas')
  it('볼륨 90% 5×5 → 회복 2×5 → 강도 1×5, 성공하면 다음 주 +S', () => {
    let p = pr.init('S', 200, S)
    expect(p.base).toBe(170)
    expect(pr.sets('S', p, S).map((x) => x.weight)).toEqual([150, 150, 150, 150, 150])
    p = pr.after('S', p, made(pr.sets('S', p, S)), S).next
    expect(p.stage).toBe(2)
    expect(pr.sets('S', p, S).map((x) => x.weight)).toEqual([120, 120])
    p = pr.after('S', p, made(pr.sets('S', p, S)), S).next
    expect(pr.sets('S', p, S)).toEqual([{ type: 'T', weight: 170, reps: 5, rpe: true }])
    const r = pr.after('S', p, made(pr.sets('S', p, S)), S)
    expect(r.next.stage).toBe(1)
    expect(r.next.base).toBe(175)
  })
  it('데드는 주 1회 1×5', () => {
    const p = pr.init('D', 200, S)
    expect(pr.phases('D')).toHaveLength(1)
    expect(pr.after('D', p, made(pr.sets('D', p, S)), S).next.base).toBe(180)
  })
})

describe('Candito 6주', () => {
  const pr = programOf('candito')
  it('주마다 구성이 바뀌고 6주째 테스트', () => {
    let p = pr.init('S', 200, S)
    expect(pr.sets('S', p, S).map((x) => `${x.weight}x${x.reps}`)).toEqual(['160x6', '160x6', '160x6', '160x6'])
    for (let w = 1; w <= 5; w++) p = pr.after('S', p, made(pr.sets('S', p, S)), S).next
    expect(atTest(pr, p)).toBe(true)
  })
  it('3주차 모든 세트 6회면 기준 +2.5%, 횟수를 못 채우면 −2.5%', () => {
    const p: LiftProgress = { ...pr.init('B', 100, S), stage: 3 }
    const six = made(pr.sets('B', p, S)).map((x) => ({ ...x, reps: 6 }))
    expect(pr.after('B', p, six, S).next.base).toBe(102.5)
    const miss = made(pr.sets('B', p, S)).map((x, i) => (i === 0 ? { ...x, reps: 2 } : x))
    expect(pr.after('B', p, miss, S).next.base).toBe(97.5)
  })
  it('4주차는 무거운 세트 뒤 70% 스피드 세트', () => {
    const p: LiftProgress = { ...pr.init('S', 200, S), stage: 4 }
    expect(pr.sets('S', p, S).map((x) => x.weight)).toEqual([180, 180, 140, 140, 140])
  })
})

describe('Sheiko', () => {
  const pr = programOf('sheiko')
  it('1RM % 피라미드, 준비 4 → 강화 4 → 피킹 2 → 테스트, 데드는 세트 절반', () => {
    let p = pr.init('S', 200, S)
    expect(pr.sets('S', p, S).map((x) => x.weight)).toEqual([130, 140, 140, 150, 150, 150, 150])
    expect(pr.sets('D', p, S)).toHaveLength(4)
    expect(pr.warmFirst).toBe(true)
    const runs: number[] = []
    while (!atTest(pr, p)) {
      runs.push(p.stage)
      p = pr.after('S', p, made(pr.sets('S', p, S)), S).next
    }
    expect(runs).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3])
  })
})

describe('Conjugate', () => {
  const pr = programOf('conjugate')
  it('ME는 매주 변형 종목, 변형마다 목표를 따로 기억, DE는 3주 파동', () => {
    let p = pr.init('S', 200, S)
    // 박스 스쿼트: 200 × 90% × 0.95 = 171 → 170
    expect(pr.variant?.('S', p)?.id).toBe('Box_Squat')
    expect(pr.sets('S', p, S)).toEqual([{ type: 'T', weight: 170, reps: 1, rpe: true }])
    const r = pr.after('S', p, made(pr.sets('S', p, S), { rpe: 9 }), S)
    expect(r.change).toBe(5)
    p = r.next
    expect(p.me?.Box_Squat).toBe(175)
    expect(p.stage).toBe(2)
    expect(pr.variant?.('S', p)).toBeNull()
    const de = pr.sets('S', p, S)
    expect(de).toHaveLength(10)
    expect(de[0].weight).toBe(100)
    p = pr.after('S', p, made(de), S).next
    // 다음 주는 프론트 스쿼트: 200 × 90% × 0.8 = 144 → 140 (S=5)
    expect(pr.variant?.('S', p)?.id).toBe('Front_Barbell_Squat')
    expect(pr.sets('S', p, S)[0].weight).toBe(140)
    // 3주 뒤 박스 스쿼트로 돌아오면 지난번 목표 그대로
    for (let i = 0; i < 4; i++) p = pr.after('S', p, made(pr.sets('S', p, S), { rpe: 9.5 }), S).next
    expect(pr.variant?.('S', p)?.id).toBe('Box_Squat')
    expect(pr.sets('S', p, S)[0].weight).toBe(175)
  })
})

describe('RTS / DUP 블록', () => {
  const pr = programOf('rts')
  it('RPE 탑세트 + 10~15% 백오프, 볼륨 → 파워 → 근력일, 탑세트로 추정 1RM 갱신', () => {
    let p = pr.init('S', 200, S)
    const v = pr.sets('S', p, S)
    // 8회 @8 = 총 10회 → 200 × 73.9% = 147.8 → 145
    expect(v[0]).toMatchObject({ type: 'T', reps: 8, at: 8, weight: 145 })
    expect(v.slice(1).map((x) => x.weight)).toEqual([120, 120, 120])
    // 145 × 8 @7 = 총 11회 → 145 ÷ 70.7% = 205
    p = pr.after('S', p, made([v[0]], { rpe: 7 }), S).next
    expect(p.base).toBe(205)
    expect(pr.sets('S', p, S).every((x) => x.type === 'N' && x.at === 6)).toBe(true)
    expect(pr.today?.('S', p)).toBe('파워일')
  })
  it('6회 · 6회 · 3회 뒤 테스트', () => {
    let p = pr.init('B', 100, S)
    let n = 0
    while (!atTest(pr, p)) {
      p = pr.after('B', p, made(pr.sets('B', p, S), { rpe: 8 }), S).next
      n++
    }
    expect(n).toBe(15)
  })
})

describe('추정 1RM', () => {
  it('RPE 탑세트가 없으면 암렙으로', () => {
    // 100 × 6 → 100 ÷ 83.7% = 119.5
    expect(sessionE1rm([{ type: 'A', weight: 100, reps: 6, done: true }])).toBe(119.5)
    expect(sessionE1rm([{ type: 'T', weight: 100, reps: 5, done: true }])).toBeNull()
  })
  it('실패한 탑세트는 실제로 든 개수로', () => {
    // 150 × 3 → 150 ÷ 92.2% = 162.5
    expect(sessionE1rm([{ type: 'T', weight: 150, reps: 5, done: true, rpe: 'fail', got: 3 }])).toBe(162.5)
    expect(sessionE1rm([{ type: 'T', weight: 150, reps: 5, done: true, rpe: 'fail' }])).toBeNull()
  })
})

describe('RPE 없는 기록 추정 1RM', () => {
  it('가장 무거운 세트가 아니라 가장 큰 추정치', () => {
    // 100 × 1 → 100, 90 × 8 → 90 ÷ 78.6% = 114.5
    expect(roughE1rm([{ type: 'N', weight: 100, reps: 1, done: true }, { type: 'N', weight: 90, reps: 8, done: true }])).toBe(114.5)
  })
  it('웜업·안 한 세트는 빼고, 실패 세트는 든 개수로', () => {
    expect(roughE1rm([{ type: 'W', weight: 200, reps: 5, done: true }, { type: 'N', weight: 100, reps: 5, done: false }])).toBeNull()
    expect(roughE1rm([{ type: 'N', weight: 100, reps: 5, done: true, rpe: 'fail', got: 2 }])).toBe(104.5)
  })
})

describe('저장된 추정 1RM 다시 계산', () => {
  it('예전 공식 값은 지금 공식으로, RPE 없어서 비어 있던 건 그대로', () => {
    const old = { sets: [{ type: 'T' as const, weight: 100, reps: 1, done: true, rpe: 10 as const }], e1rm: 103.5 }
    expect(recalcE1rm(old).e1rm).toBe(100)
    const none = { sets: [{ type: 'T' as const, weight: 100, reps: 5, done: true }], e1rm: null }
    expect(recalcE1rm(none)).toBe(none)
  })
})

describe('OHP', () => {
  it('OHP가 메인인 프로그램만 ohp', () => {
    expect(PROGRAMS.filter((x) => x.ohp).map((x) => x.id)).toEqual(['ss', 'linear', 'gzclp', 'texas', '531', 'free'])
  })
  it('OHP는 벤치처럼 상체로 계산 (StrongLifts 5×5, 성공 +S)', () => {
    const pr = programOf('linear')
    const p = pr.init('O', 60, S)
    expect(pr.sets('O', p, S)).toHaveLength(5)
    expect(pr.after('O', p, made(pr.sets('O', p, S)), S).next.top).toBe(p.top + S)
  })
  it('5/3/1 OHP: 사이클 끝 TM +S (상체)', () => {
    const pr = programOf('531')
    const p: LiftProgress = { ...pr.init('O', 60, 2.5), stage: 4 }
    expect(pr.advance('O', p, 2.5).next.tm).toBe(52.5 + 2.5)
  })
})

describe('ST LOG 근비대 블록', () => {
  it('백오프 없이 같은 무게 8회 × 4세트, 마지막 세트 RPE로 증량', () => {
    const prog = programOf('stlog')
    const p = prog.init('D', 200, 5)
    const sets = prog.sets('D', p, 5)
    expect(sets).toHaveLength(4)
    expect(sets.every((s) => s.type === 'M' && s.weight === 140 && s.reps === 8)).toBe(true)
    const done = sets.map((s, i) => ({ ...s, done: true, rpe: (i === 3 ? 7 : 8) as 7 | 8 }))
    expect(prog.after('D', p, done, 5).next.top).toBe(145)
  })
})

describe('volumeSets', () => {
  it('처방의 백오프만, 없으면 1RM 70% × 5 × 3', () => {
    const st = programOf('stlog')
    const p = st.init('S', 100, 2.5)
    const v = volumeSets(st, 'S', p, 2.5)
    expect(v.length).toBeGreaterThan(0)
    expect(v.every((x) => x.type === 'B' && !x.rpe)).toBe(true)
    const ss = programOf('ss')
    expect(volumeSets(ss, 'D', ss.init('D', 100, 2.5), 2.5)).toEqual(Array(3).fill({ type: 'B', weight: 70, reps: 5, rpe: false }))
  })
})

describe('5/3/1 보조 세트 선택 · GZCLP 5RM', () => {
  it('FSL 5×5 / BBB 5×10 @TM 50% / 없음', () => {
    const pr = programOf('531')
    const p = pr.init('S', 100, 2.5)
    const bo = (sup?: 'fsl' | 'bbb' | 'none') => pr.sets('S', { ...p, sup }, 2.5).filter((x) => x.type === 'B').map((x) => `${x.weight}x${x.reps}`)
    expect(bo()).toEqual(Array(5).fill('57.5x5')) // TM 90 × 65%
    expect(bo('bbb')).toEqual(Array(5).fill('45x10'))
    expect(bo('none')).toEqual([])
  })
  it('GZCLP 재시작은 5RM의 85%', () => {
    const pr = programOf('gzclp')
    const rm = 100 / pctAt(5) // 5RM 100kg → 1RM
    expect(pr.init('S', rm, 2.5).top).toBe(85)
  })
})

describe('탑세트 프로그램 웜업', () => {
  it('탑세트 170 데드: 마지막 웜업이 92%대', () => {
    const w = warmups(170, { lift: 'D', step: 2.5, bar: 20, unit: 'kg', heavy: true })
    expect(w[w.length - 1].weight).toBeGreaterThanOrEqual(155)
  })
})
