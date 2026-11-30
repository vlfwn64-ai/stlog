// ST LOG 훈련 로직 — 화면과 무관한 순수 함수만 둔다.

/** 3대 (티어·합계·목표는 이 셋만) */
export type Big3 = 'S' | 'B' | 'D'
/** O: OHP. 프로그램에 OHP가 있을 때만 쓰는 상체 종목 (3대 자리 밖) */
export type LiftKey = Big3 | 'O'
export type Unit = 'kg' | 'lb'
/** 사이클 안의 줄 번호 (Candito 6주가 6줄로 가장 길다) */
export type Stage = 1 | 2 | 3 | 4 | 5 | 6
/** N: 일반 세트 (칸에 1, 2, 3 번호) */
export type SetType = 'N' | 'W' | 'T' | 'B' | 'A' | 'D' | 'S' | 'F'
/** RPE 값. 'fail'은 실패, 'skip'은 잘 모르겠음 (무게 계산에 안 씀) */
export type Rpe = 6 | 7 | 8 | 9 | 9.5 | 10 | 'fail' | 'skip'

export const LIFTS: Big3[] = ['S', 'B', 'D']
/** 프로그램 계산에서 OHP는 벤치처럼 상체로 본다 */
export const asBig3 = (k: LiftKey): Big3 => (k === 'O' ? 'B' : k)

/** 단계별 탑세트 횟수·비율, 백오프 비율·세트수×횟수 */
export const STAGES = {
  1: { topReps: 5, topPct: 0.84, boPct: 0.69, boSets: 3, boReps: { S: 8, B: 8, D: 6 } },
  2: { topReps: 3, topPct: 0.89, boPct: 0.74, boSets: 3, boReps: { S: 6, B: 6, D: 5 } },
  3: { topReps: 2, topPct: 0.92, boPct: 0.77, boSets: 3, boReps: { S: 5, B: 5, D: 4 } },
} as const

/** 디로드 세트 (오늘 1RM의 65%) */
export const DELOAD = { pct: 0.65, sets: 3, reps: { S: 5, B: 5, D: 5, O: 5 }, setsD: 2 }

/** 증량 폭 S = 최소 원판 × 2 */
export const stepOf = (minPlate: number) => minPlate * 2

/** S 단위로 내림 (부동소수 오차 보정) */
export function roundDown(w: number, step: number): number {
  const n = Math.floor(w / step + 1e-9)
  return +(n * step).toFixed(2)
}

export interface Prescription {
  top: number
  backoff: number
}

/** 단계 시작 시 처방 = 1RM × 단계 비율 (S 단위 내림) */
export function stagePrescription(oneRM: number, stage: 1 | 2 | 3, step: number): Prescription {
  const s = STAGES[stage]
  return { top: roundDown(oneRM * s.topPct, step), backoff: roundDown(oneRM * s.boPct, step) }
}

/** 탑세트 RPE → 다음 세션 증감 (+1 / 0 / −1 단위 S) */
export function topDelta(rpe: Rpe): -1 | 0 | 1 {
  if (rpe === 'skip') return 0
  if (rpe === 'fail') return -1
  if (rpe <= 8) return 1
  if (rpe === 9) return 0
  return -1 // 9.5, 10
}

/** 백오프 마지막 세트 RPE → 다음 세션 증감 */
export function backoffDelta(rpe: Rpe): -1 | 0 | 1 {
  if (rpe === 'skip') return 0
  if (rpe === 'fail') return -1
  if (rpe <= 8) return 1
  return 0
}

/**
 * RPE 표 (RTS): 한계까지 남은 총 횟수(횟수 + RIR)별 1RM 대비 비율.
 * 1 = 100%, 2 = 95.5% … 12 = 68%. 사이 값(RPE 9.5 등)은 선형 보간
 */
const RPE_TABLE = [1, 0.955, 0.922, 0.892, 0.863, 0.837, 0.811, 0.786, 0.762, 0.739, 0.707, 0.68]
/** 이 횟수를 넘으면 추정이 너무 부정확해서 계산하지 않는다 */
export const E1RM_MAX_REPS = 15

/** 총 횟수 n(횟수 + RIR)으로 들 수 있는 무게 ÷ 1RM. 12 넘으면 Epley 기울기로 이어 붙인다 */
export function pctAt(n: number): number {
  if (n <= 1) return 1
  if (n <= RPE_TABLE.length) {
    const i = Math.floor(n) - 1
    const f = n - Math.floor(n)
    return f === 0 ? RPE_TABLE[i] : RPE_TABLE[i] + (RPE_TABLE[i + 1] - RPE_TABLE[i]) * f
  }
  const k = RPE_TABLE.length
  return RPE_TABLE[k - 1] * (1 + k / 30) / (1 + n / 30)
}

/** 추정 1RM: 무게 ÷ RPE 표 비율(횟수 + RIR). 실패·모름·15회 초과면 null */
export function e1rm(weight: number, reps: number, rpe: Rpe): number | null {
  if (rpe === 'fail' || rpe === 'skip' || reps <= 0 || reps > E1RM_MAX_REPS) return null
  const rir = 10 - rpe
  return Math.round((weight / pctAt(reps + rir)) * 2) / 2
}

export interface WarmSet {
  weight: number
  reps: number
}

/**
 * 웜업 계산 (탑세트/1차 시도 무게 기준)
 * 빈 바×10 (데드는 60kg/135lb×5) → 40%×5(데드 제외) → 60%×3 → 75%×2 → 85%×1 → 92%×1(3단계·테스트)
 * S 단위 내림, 중복·이전보다 가볍거나 같은 단계·목표 이상은 생략
 * 초반(40%·60%)은 원판 끼우기 편하게 한쪽 5kg(lb) 단위로 내림 (예: 65 → 60)
 */
export function warmups(
  target: number,
  opts: { lift: LiftKey; step: number; bar: number; unit: Unit; heavy: boolean },
): WarmSet[] {
  const { lift, step, bar, unit, heavy } = opts
  const out: WarmSet[] = []
  const first = lift === 'D' ? { weight: unit === 'kg' ? 60 : 135, reps: 5 } : { weight: bar, reps: 10 }
  if (first.weight < target) out.push(first)
  const steps: [number, number][] = [
    [0.4, 5],
    [0.6, 3],
    [0.75, 2],
    [0.85, 1],
  ]
  if (heavy) steps.push([0.92, 1])
  for (const [pct, reps] of steps) {
    if (lift === 'D' && pct === 0.4) continue
    // 초반 웜업은 한쪽 원판이 5 단위 (20+2.5 대신 20)
    const w = pct <= 0.6 ? +(bar + roundDown((target * pct - bar) / 2, 5) * 2).toFixed(2) : roundDown(target * pct, step)
    const last = out.length ? out[out.length - 1].weight : bar
    if (w <= last || w <= bar || w >= target) continue
    out.push({ weight: w, reps })
  }
  return out
}

/** 테스트 1차 시도 = 지금 1RM의 96% (S 단위 내림) */
export const firstAttempt = (oneRM: number, step: number) => roundDown(oneRM * 0.96, step)

export interface SessionOutcome {
  /** 탑세트 실제 무게 */
  topWeight: number
  topRpe: Rpe
  /** 백오프 마지막 세트 실제 무게 */
  boWeight: number
  boRpe: Rpe
}

export interface LiftProgress {
  oneRM: number
  stage: Stage
  top: number
  backoff: number
  /** 증량 없이 끝난 연속 세션 수 */
  stall: number
  /** 트레이닝 맥스 (5/3/1) */
  tm?: number
  /** 프로그램별 기준 무게 (Texas 강도일 5회 목표, Candito 기준 1RM, RTS 추정 1RM, Conjugate ME 싱글) */
  base?: number
  /** 이번 줄에서 한 세션 수 (Sheiko·RTS 블록, Conjugate DE 파동) */
  count?: number
  /** 3주차 암렙 실패 (5/3/1) */
  fail?: boolean
}

/**
 * 세션 결과로 다음 처방 계산.
 * 탑세트 증량이 없던 세션이 2번 연속이면 다음 단계로 자동 전환.
 */
export function nextAfterSession(
  p: LiftProgress,
  o: SessionOutcome,
  step: number,
): { next: LiftProgress; topChange: number; boChange: number; advanced: boolean } {
  const td = topDelta(o.topRpe)
  const bd = backoffDelta(o.boRpe)
  const top = Math.max(step, +(o.topWeight + td * step).toFixed(2))
  const backoff = Math.max(step, +(o.boWeight + bd * step).toFixed(2))
  const stall = td > 0 ? 0 : p.stall + 1
  let next: LiftProgress = { ...p, top, backoff, stall }
  let advanced = false
  if (stall >= 2 && p.stage < 4) {
    next = advanceStage(next, step)
    advanced = true
  }
  return { next, topChange: +(top - o.topWeight).toFixed(2), boChange: +(backoff - o.boWeight).toFixed(2), advanced }
}

/** 다음 단계로 (1→2→3→4 테스트) */
export function advanceStage(p: LiftProgress, step: number): LiftProgress {
  if (p.stage >= 3) return { ...p, stage: 4, stall: 0 }
  const stage = (p.stage + 1) as 1 | 2 | 3
  return { ...p, stage, stall: 0, ...stagePrescription(p.oneRM, stage, step) }
}

/** 새 사이클 시작 (1단계) */
export function newCycle(oneRM: number, step: number): LiftProgress {
  return { oneRM, stage: 1, stall: 0, ...stagePrescription(oneRM, 1, step) }
}

/** 테스트 결과 → 새 1RM (최고 성공 중량, 기존보다 낮으면 유지) */
export function testResult(prevRM: number, attempts: { weight: number; ok: boolean }[]): number {
  const best = attempts.filter((a) => a.ok).reduce((m, a) => Math.max(m, a.weight), 0)
  return Math.max(prevRM, best)
}

/** 오늘 디로드 세트 */
export function deloadSets(lift: LiftKey, oneRM: number, step: number): WarmSet[] {
  const w = roundDown(oneRM * DELOAD.pct, step)
  const n = lift === 'D' ? DELOAD.setsD : DELOAD.sets
  return Array.from({ length: n }, () => ({ weight: w, reps: DELOAD.reps[lift] }))
}
