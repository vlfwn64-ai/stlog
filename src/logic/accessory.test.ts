import { describe, expect, it } from 'vitest'
import { accNext, accessoriesOf } from './accessory'

const rm = () => 100
const sets = (weight: number, reps: number[], goal: number, done = true) => reps.map((r) => ({ weight, reps: r, goal, done }))

describe('보조 종목 처방', () => {
  it('프로그램·종목별 보조 종목', () => {
    expect(accessoriesOf('gzclp', 'S').map((x) => x.ex)).toEqual(['Barbell_Bench_Press_-_Medium_Grip', 'Wide-Grip_Lat_Pulldown'])
    expect(accessoriesOf('gzclp', 'D').map((x) => x.ex)).toEqual(['Standing_Military_Press', 'One-Arm_Dumbbell_Row'])
    expect(accessoriesOf('ss', 'O')[0].ex).toBe('Power_Clean')
    expect(accessoriesOf('linear', 'B')[0].ex).toBe('Bent_Over_Barbell_Row')
    expect(accessoriesOf('stlog', 'S')).toEqual([])
    expect(accessoriesOf(undefined, 'S')).toEqual([])
  })
  it('처음엔 연결된 1RM 비율, T3는 직접 입력', () => {
    const [t2, t3] = accessoriesOf('gzclp', 'S')
    expect(accNext(t2, null, rm, 2.5)).toEqual({ weight: 50, reps: 10, sets: 3 })
    expect(accNext(t3, null, rm, 2.5)).toEqual({ weight: 0, reps: 15, sets: 3 })
  })
  it('T2: 성공하면 증량, 실패하면 3×8 → 3×6 → 85%로 3×10', () => {
    const t2 = accessoriesOf('gzclp', 'B')[0] // 스쿼트 T2: 하체 +2S
    expect(accNext(t2, sets(50, [10, 10, 10], 10), rm, 2.5)).toEqual({ weight: 55, reps: 10, sets: 3 })
    expect(accNext(t2, sets(50, [10, 10, 7], 10), rm, 2.5)).toEqual({ weight: 50, reps: 8, sets: 3 })
    expect(accNext(t2, sets(50, [8, 6, 6], 8), rm, 2.5)).toEqual({ weight: 50, reps: 6, sets: 3 })
    expect(accNext(t2, sets(50, [6, 6, 4], 6), rm, 2.5)).toEqual({ weight: 42.5, reps: 10, sets: 3 })
  })
  it('T3: 마지막 세트 25회 이상이면 +S', () => {
    const t3 = accessoriesOf('gzclp', 'S')[1]
    expect(accNext(t3, sets(40, [15, 15, 25], 15), rm, 2.5).weight).toBe(42.5)
    expect(accNext(t3, sets(40, [15, 15, 20], 15), rm, 2.5).weight).toBe(40)
  })
  it('lp: 다 하면 +S, 못 하면 유지', () => {
    const row = accessoriesOf('linear', 'B')[0]
    expect(accNext(row, sets(50, [5, 5, 5, 5, 5], 5), rm, 2.5).weight).toBe(52.5)
    expect(accNext(row, sets(50, [5, 5, 5, 5, 3], 5), rm, 2.5).weight).toBe(50)
    expect(accNext(row, sets(50, [5, 5, 5, 5, 5], 5, false), rm, 2.5).weight).toBe(50)
  })
})
