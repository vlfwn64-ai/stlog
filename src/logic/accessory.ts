// 보조 종목 자동 처방: 원래 프로그램에 있는 보조 종목(파워클린·로우·GZCLP T2/T3)을
// 3대 훈련 뒤 '이어서 자유 훈련하기'에 채워 넣는다. 화면과 무관한 순수 함수만 둔다.
// 다음 무게는 같은 운동의 지난 ETC 기록으로 정한다 (없으면 연결된 종목 1RM의 비율로 시작).
import type { LiftKey } from './program'
import { roundDown } from './program'
import type { ProgramId } from './programs'

/** lp: 다 하면 +inc, 못 하면 유지 · t2: 3×10 → 3×8 → 3×6 → 85%로 3×10 · t3: 마지막 세트 25회 이상이면 +S */
export type AccRule = 'lp' | 't2' | 't3'
export interface AccSpec {
  /** src/data/exercises.json의 id */
  ex: string
  rule: AccRule
  sets: number
  reps: number
  /** 처음 할 때 무게 = 이 종목 1RM × pct (없으면 0, 직접 입력) */
  from?: { lift: LiftKey; pct: number }
  /** 성공했을 때 올리는 양 (S의 배수) */
  inc: 1 | 2
}
/** 지난번 세트 (ETC 기록의 SetRow와 같은 모양에서 필요한 것만) */
export interface AccLast {
  weight: number
  reps: number
  done: boolean
  goal?: number
}

const T2: Record<LiftKey, AccSpec> = {
  S: { ex: 'Barbell_Squat', rule: 't2', sets: 3, reps: 10, from: { lift: 'S', pct: 0.5 }, inc: 2 },
  B: { ex: 'Barbell_Bench_Press_-_Medium_Grip', rule: 't2', sets: 3, reps: 10, from: { lift: 'B', pct: 0.5 }, inc: 1 },
  D: { ex: 'Barbell_Deadlift', rule: 't2', sets: 3, reps: 10, from: { lift: 'D', pct: 0.5 }, inc: 2 },
  O: { ex: 'Standing_Military_Press', rule: 't2', sets: 3, reps: 10, from: { lift: 'O', pct: 0.5 }, inc: 1 },
}
const T3 = (ex: string): AccSpec => ({ ex, rule: 't3', sets: 3, reps: 15, inc: 1 })
const PULLDOWN = T3('Wide-Grip_Lat_Pulldown')
const DB_ROW = T3('One-Arm_Dumbbell_Row')

/** 프로그램 · 오늘 메인 종목 → 이어서 할 보조 종목 */
const ACC: Partial<Record<ProgramId, Partial<Record<LiftKey, AccSpec[]>>>> = {
  // Starting Strength B날 (스쿼트·OHP·파워클린)
  ss: { O: [{ ex: 'Power_Clean', rule: 'lp', sets: 5, reps: 3, from: { lift: 'D', pct: 0.4 }, inc: 1 }] },
  // StrongLifts A날 (스쿼트·벤치·로우)
  linear: { B: [{ ex: 'Bent_Over_Barbell_Row', rule: 'lp', sets: 5, reps: 5, from: { lift: 'B', pct: 0.5 }, inc: 1 }] },
  // GZCLP: A1 스쿼트/벤치, B1 OHP/데드, A2 벤치/스쿼트, B2 데드/OHP. T3는 A날 랫풀다운, B날 덤벨 로우
  gzclp: { S: [T2.B, PULLDOWN], B: [T2.S, PULLDOWN], O: [T2.D, DB_ROW], D: [T2.O, DB_ROW] },
}

export const accessoriesOf = (prog: ProgramId | undefined, lift: LiftKey): AccSpec[] => (prog ? (ACC[prog]?.[lift] ?? []) : [])

/** 이번에 할 세트 (무게 · 횟수 × 세트 수). 무게 0은 직접 입력 */
// shortcut: lp는 같은 무게 3연속 실패 디로드가 없다. 보조 종목에서 정체가 잦으면 실패 횟수를 기록에 남겨 추가
export function accNext(spec: AccSpec, last: AccLast[] | null, oneRM: (l: LiftKey) => number, step: number): { weight: number; reps: number; sets: number } {
  const start = spec.from ? roundDown(oneRM(spec.from.lift) * spec.from.pct, step) : 0
  const work = last?.filter((r) => r.weight > 0 || r.reps > 0) ?? []
  if (!work.length) return { weight: Math.max(0, start), reps: spec.reps, sets: spec.sets }
  const w = Math.max(...work.map((r) => r.weight))
  const inc = spec.inc * step
  if (spec.rule === 't3') {
    const lastReps = work[work.length - 1].reps
    return { weight: lastReps >= 25 ? +(w + inc).toFixed(2) : w, reps: spec.reps, sets: spec.sets }
  }
  const goal = work[0].goal ?? spec.reps
  const made = work.every((r) => r.done && r.reps >= (r.goal ?? goal))
  if (made) return { weight: +(w + inc).toFixed(2), reps: goal, sets: spec.sets }
  if (spec.rule === 'lp') return { weight: w, reps: goal, sets: spec.sets }
  // T2: 같은 무게로 횟수를 줄이고, 3×6도 못 하면 85%로 3×10부터 다시
  if (goal > 6) return { weight: w, reps: goal - 2, sets: spec.sets }
  return { weight: Math.max(step, roundDown(w * 0.85, step)), reps: spec.reps, sets: spec.sets }
}
