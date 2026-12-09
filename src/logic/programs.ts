// 프로그램 10종 (초급 3 · 중급 4 · 고급 3). 화면과 무관한 순수 함수만 둔다.
// 모든 프로그램은 같은 LiftProgress를 쓰고, stage = 이번 사이클의 몇 번째 줄인지.
// 앱은 3대와 OHP(원래 메인 종목일 때, 벤치처럼 계산)를 자동 계산한다. 보조 종목(파워클린·로우·GZCLP T2/T3)은 accessory.ts, 변형 종목은 뺐다.
// top·backoff는 화면에 보여줄 대표 무게(withMain으로 맞춘다), tm은 5/3/1 트레이닝 맥스, base는 프로그램별 기준 무게.
import { L } from '../i18n'
import type { Big3, LiftKey, LiftProgress, Rpe, SetType, Stage } from './program'
import type { WorkStage } from './program'
import { HYP_SETS, STAGES, asBig3, advanceStage, e1rm, newCycle, nextAfterSession, pctAt, roundDown, stagePrescription } from './program'

export type ProgramId = 'ss' | 'linear' | 'gzclp' | 'texas' | '531' | 'candito' | 'stlog' | 'sheiko' | 'conjugate' | 'rts' | 'free'
export type Level = 0 | 1 | 2

/** 처방 세트 하나. type 'A'는 암렙(정한 횟수 이상 할 수 있는 만큼) */
export interface WorkSet {
  type: SetType
  weight: number
  reps: number
  /** 완료할 때 RPE를 묻는지 */
  rpe: boolean
  /** 목표 RPE (화면에 @8로 표시) */
  at?: number
}

/** 기록된 세트 (세션 결과 판정용) */
export interface DoneSet {
  type: SetType
  weight: number
  reps: number
  done: boolean
  rpe?: Rpe
  goal?: number
  /** 실패한 세트에서 실제로 든 개수, 보조세트에서 혼자 든 개수 */
  got?: number
}

/** 혼자 든 횟수: 보조세트(S)는 도움 없이 든 개수만 센다 */
export const solo = (r: DoneSet) => (r.type === 'S' ? (r.got ?? 0) : r.reps)

export interface Phase {
  n: Stage
  label: string
  /** 줄 이름 아래 작은 글씨 (예: 5+) */
  sub?: string
  test?: boolean
}

export interface AfterResult {
  next: LiftProgress
  /** 대표 무게 변화 */
  change: number
  /** 백오프 무게 변화 (ST LOG 기본만) */
  boChange: number
  /** 다음 줄(단계·주·날)로 넘어갔는지 */
  advanced: boolean
  /** 새 사이클이 시작됐는지 (5/3/1 4주 끝) */
  newCycle: boolean
}

/** 프로그램 정의. K는 받는 종목 (정의는 3대만, 밖에서는 OHP도 받는다) */
interface ProgramDef<K extends LiftKey> {
  id: ProgramId
  level: Level
  /** 이 수준의 추천 프로그램 */
  rec: boolean
  name: () => string
  desc: () => string
  flow: () => string
  phases: (lift: K) => Phase[]
  /** 이 줄이면 오늘은 1RM 테스트 (없으면 null) */
  testStage: Stage | null
  /** '다음 단계로' 버튼 */
  canAdvance: boolean
  advanceLabel: () => string
  /** 확인 팝업 제목에 쓰는 말: 다음 주 / 다음 단계 / 다음 날 */
  nextWord?: () => string
  init: (lift: K, oneRM: number, step: number) => LiftProgress
  /** 1RM을 직접 바꿨을 때 지금 줄 처방을 다시 계산 */
  rebase: (lift: K, p: LiftProgress, oneRM: number, step: number) => LiftProgress
  sets: (lift: K, p: LiftProgress, step: number) => WorkSet[]
  /** hypMax: ST LOG 기본 근비대 블록 세션 수 (설정) */
  after: (lift: K, p: LiftProgress, done: DoneSet[], step: number, hypMax?: number) => AfterResult
  advance: (lift: K, p: LiftProgress, step: number) => AfterResult
  /** 웜업을 92%까지 하는지 */
  heavy: (p: LiftProgress) => boolean
  /** 'T' 세트를 '탑세트'로 부르는지 (아니면 '본세트') */
  topSet?: boolean
  /** 웜업을 첫 본세트 무게까지만 (Sheiko처럼 본세트가 피라미드로 올라가는 경우) */
  warmFirst?: boolean
  /** 같은 줄 안에서 오늘이 무슨 날인지 (예: 볼륨일, 2/4회차) */
  today?: (lift: K, p: LiftProgress) => string
  /** base 값을 화면에 보여줄 이름 */
  baseLabel?: () => string
  /** 오늘 본 종목 대신 하는 변형 종목 (Conjugate ME). 기록은 본 종목 추정 1RM·PR에 안 넣는다 */
  variant?: (lift: K, p: LiftProgress) => Variant | null
}
/** 앱이 쓰는 프로그램: OHP('O')는 벤치처럼 상체로 계산 */
export type Program = ProgramDef<LiftKey> & {
  /** 원래 프로그램에 OHP가 메인 종목으로 있는지 (홈에 OHP 칸) */
  ohp: boolean
}
type Def = ProgramDef<Big3>
function wrap(d: Def, ohp: boolean): Program {
  const k = asBig3
  return {
    ...d,
    ohp,
    phases: (l) => d.phases(k(l)),
    init: (l, rm, st) => d.init(k(l), rm, st),
    rebase: (l, p, rm, st) => d.rebase(k(l), p, rm, st),
    sets: (l, p, st) => d.sets(k(l), p, st),
    after: (l, p, done, st, hm) => d.after(k(l), p, done, st, hm),
    advance: (l, p, st) => d.advance(k(l), p, st),
    today: d.today && ((l, p) => (d.today as NonNullable<Def['today']>)(k(l), p)),
    variant: d.variant && ((l, p) => (d.variant as NonNullable<Def['variant']>)(k(l), p)),
  }
}

const work = (done: DoneSet[]) => done.filter((r) => r.type !== 'W')
/** 마지막으로 RPE를 적은 세트 (잘 모르겠음은 빼고) */
const lastRpe = (done: DoneSet[], type: SetType) => [...done].reverse().find((r) => r.type === type && r.done && r.rpe !== undefined && r.rpe !== 'skip')
/** 상체 +S, 하체 +2S (GZCLP·5/3/1: 상체 5lb, 하체 10lb) */
const incOf = (lift: LiftKey, step: number) => (lift === 'B' ? step : 2 * step)
/** 스쿼트·벤치 +S, 데드 +2S (Starting Strength·StrongLifts) */
const incLin = (lift: LiftKey, step: number) => (lift === 'D' ? 2 * step : step)
const add = (w: number, d: number, step: number) => Math.max(step, +(w + d).toFixed(2))
const same = (p: LiftProgress): AfterResult => ({ next: p, change: 0, boChange: 0, advanced: false, newCycle: false })
const moved = (p: LiftProgress): AfterResult => ({ ...same(p), advanced: true })
const rep = (n: number, s: WorkSet) => Array.from({ length: n }, () => ({ ...s }))
const pctOf = (base: number, pct: number, step: number) => Math.max(step, roundDown(base * pct, step))
/** 정한 횟수를 다 했는지 (세트를 안 했거나, 횟수가 모자라거나, 실패면 false) */
const allMade = (done: DoneSet[], goal: number) => {
  const w = work(done)
  return w.length > 0 && w.every((r) => r.done && solo(r) >= (r.goal ?? goal) && r.rpe !== 'fail')
}
const anyDone = (done: DoneSet[]) => work(done).some((r) => r.done)
/** 추정 1RM에서 횟수·RPE로 무게 (앱의 추정 1RM 공식을 거꾸로) */
const loadAt = (est: number, reps: number, rpe: number, step: number) => pctOf(est, pctAt(reps + 10 - rpe), step)

// ───────── 초급: Starting Strength · StrongLifts 5×5 (성공하면 매번 증량) ─────────
function linearLP(o: { id: ProgramId; rec: boolean; sets: number; start: number; name: () => string; desc: () => string; flow: () => string }): Def {
  const n = (lift: Big3) => (lift === 'D' ? 1 : o.sets)
  const prog: Def = {
    id: o.id,
    level: 0,
    rec: o.rec,
    name: o.name,
    desc: o.desc,
    flow: o.flow,
    phases: (lift) => [{ n: 1, label: `${n(lift)}×5` }],
    testStage: null,
    canAdvance: false,
    advanceLabel: () => '',
    init: (_l, oneRM, step) => {
      const top = pctOf(oneRM, o.start, step)
      return { oneRM, stage: 1, stall: 0, top, backoff: top }
    },
    rebase: (l, p, oneRM, step) => ({ ...p, ...prog.init(l, oneRM, step), stage: p.stage }),
    sets: (lift, p) => Array.from({ length: n(lift) }, (_, i) => ({ type: 'T' as SetType, weight: p.top, reps: 5, rpe: i === n(lift) - 1 })),
    after: (lift, p, done, step) => {
      if (!anyDone(done)) return same(p)
      let top = p.top
      let stall = p.stall
      if (allMade(done, 5)) {
        top = add(top, incLin(lift, step), step)
        stall = 0
      } else if (++stall >= 3) {
        // 같은 무게에서 3번 실패하면 10% 내려서 다시
        top = pctOf(top, 0.9, step)
        stall = 0
      }
      return { next: { ...p, top, backoff: top, stall }, change: +(top - p.top).toFixed(2), boChange: 0, advanced: false, newCycle: false }
    },
    advance: (_l, p) => same(p),
    heavy: () => false,
  }
  return prog
}

const ss = linearLP({
  id: 'ss',
  rec: false,
  sets: 3,
  start: 0.75,
  name: () => 'Starting Strength',
  desc: () => L('스쿼트·벤치·OHP 3×5, 데드 1×5. 성공하면 매 훈련 무게를 올려요. 파워클린은 이어서 하는 자유 훈련에 자동으로 들어가요.', 'Squat, bench and press 3×5, deadlift 1×5. Add weight every session you make it. Power cleans are added to the follow-up free training.'),
  flow: () => L('3×5 · 매번 증량', '3×5 · add weight each time'),
})

const linear = linearLP({
  id: 'linear',
  rec: true,
  sets: 5,
  start: 0.7,
  name: () => 'StrongLifts 5×5',
  desc: () => L('스쿼트·벤치·OHP 5×5, 데드 1×5. 성공하면 매 훈련 무게를 올리고, 같은 무게에서 3번 실패하면 10% 내려요.', 'Squat, bench and press 5×5, deadlift 1×5. Add weight each session; after 3 misses at a weight, drop 10%.'),
  flow: () => L('5×5 · 매번 증량', '5×5 · add weight each time'),
})

// ───────── 초급: GZCLP (T1만. 막히면 세트 구성을 바꿔서 이어감) ─────────
const GZ: Record<1 | 2 | 3, [number, number]> = { 1: [5, 3], 2: [6, 2], 3: [10, 1] }
const gzclp: Def = {
  id: 'gzclp',
  level: 0,
  rec: false,
  name: () => 'GZCLP',
  desc: () => L('T1(고중량) 3대를 5×3+로 시작해 성공하면 증량하고, 막히면 같은 무게로 6×2+, 10×1+로 바꿔요. T2·T3는 이어서 하는 자유 훈련에 자동으로 들어가요.', 'T1 lifts start at 5×3+. Add weight when you make it; when you stall, switch to 6×2+ then 10×1+ at the same weight. T2/T3 are added to the follow-up free training.'),
  flow: () => '5×3+ → 6×2+ → 10×1+ → 5RM',
  phases: () => [
    { n: 1, label: '5×3', sub: '3+' },
    { n: 2, label: '6×2', sub: '2+' },
    { n: 3, label: '10×1', sub: '1+' },
    { n: 4, label: '5RM', test: true },
  ],
  testStage: 4,
  canAdvance: true,
  advanceLabel: () => L('다음 단계로', 'Next stage'),
  // 원래는 5RM의 85%에서 시작 (5RM = 1RM × 86.3%, RPE 표)
  init: (_l, oneRM, step) => {
    const top = pctOf(oneRM, 0.85 * pctAt(5), step)
    return { oneRM, stage: 1, stall: 0, top, backoff: top }
  },
  rebase: (l, p, oneRM, step) => ({ ...p, ...gzclp.init(l, oneRM, step), stage: p.stage }),
  sets: (_l, p) => {
    const [n, reps] = GZ[Math.min(3, p.stage) as 1 | 2 | 3]
    return [...rep(n - 1, { type: 'T', weight: p.top, reps, rpe: false }), { type: 'A', weight: p.top, reps, rpe: false }]
  },
  after: (lift, p, done, step) => {
    if (!anyDone(done)) return same(p)
    const reps = GZ[Math.min(3, p.stage) as 1 | 2 | 3][1]
    if (allMade(done, reps)) {
      const top = add(p.top, incOf(lift, step), step)
      return { next: { ...p, top, backoff: top, stall: 0 }, change: +(top - p.top).toFixed(2), boChange: 0, advanced: false, newCycle: false }
    }
    // 실패: 같은 무게로 다음 구성 (10×1에서도 실패하면 테스트 후 다시 5×3)
    return gzclp.advance(lift, p, step)
  },
  advance: (_l, p) => moved({ ...p, stage: Math.min(4, p.stage + 1) as Stage, stall: 0 }),
  heavy: (p) => p.stage >= 3,
}

// ───────── 중급: Texas Method (볼륨 → 회복 → 강도, 주 3회) ─────────
const texasBase = (p: LiftProgress, step: number) => p.base ?? pctOf(p.oneRM, 0.85, step)
const TEXAS_DAY = () => [L('볼륨', 'Vol.'), L('회복', 'Rec.'), L('강도', 'Int.')]
const texas: Def = {
  id: 'texas',
  level: 1,
  rec: false,
  name: () => 'Texas Method',
  desc: () =>
    L(
      '한 주에 같은 종목을 볼륨(5×5 @90%) · 회복(2×5 @볼륨의 80%) · 강도(1×5 신기록) 날로 나눠요. 강도일에 5회를 성공하면 다음 주 무게가 같이 올라요. 데드는 주 1회 1×5예요.',
      'Each week splits a lift into volume (5×5 @90%), recovery (2×5 @80% of volume) and intensity (1×5 PR) days. Hit 5 on intensity day and next week goes up. Deadlift is 1×5 once a week.',
    ),
  flow: () => L('볼륨 5×5 → 회복 2×5 → 강도 1×5', 'Vol 5×5 → Rec 2×5 → Int 1×5'),
  phases: (lift) =>
    lift === 'D'
      ? [{ n: 1, label: '1×5' }]
      : [
          { n: 1, label: TEXAS_DAY()[0], sub: '5×5' },
          { n: 2, label: TEXAS_DAY()[1], sub: '2×5' },
          { n: 3, label: TEXAS_DAY()[2], sub: '1×5' },
        ],
  testStage: null,
  canAdvance: true,
  advanceLabel: () => L('다음 날로', 'Next day'),
  nextWord: () => L('다음 날', 'Next day'),
  init: (_l, oneRM, step) => {
    const base = pctOf(oneRM, 0.85, step)
    return { oneRM, stage: 1, stall: 0, base, top: base, backoff: base }
  },
  rebase: (l, p, oneRM, step) => ({ ...p, oneRM, base: texas.init(l, oneRM, step).base }),
  sets: (lift, p, step) => {
    const base = texasBase(p, step)
    if (lift === 'D' || p.stage === 3) return [{ type: 'T', weight: base, reps: 5, rpe: true }]
    const vol = pctOf(base, 0.9, step)
    if (p.stage === 1) return Array.from({ length: 5 }, (_, i) => ({ type: 'T' as SetType, weight: vol, reps: 5, rpe: i === 4 }))
    return Array.from({ length: 2 }, (_, i) => ({ type: 'T' as SetType, weight: pctOf(vol, 0.8, step), reps: 5, rpe: i === 1 }))
  },
  after: (lift, p, done, step) => {
    if (!anyDone(done)) return same(p)
    // 볼륨·회복일은 무게를 안 바꾸고 다음 날로
    if (lift !== 'D' && p.stage < 3) return moved({ ...p, stage: (p.stage + 1) as Stage })
    const base0 = texasBase(p, step)
    let base = base0
    let stall = p.stall
    if (allMade(done, 5)) {
      base = add(base0, lift === 'D' ? 2 * step : step, step)
      stall = 0
    } else if (++stall >= 3) {
      base = pctOf(base0, 0.9, step)
      stall = 0
    }
    const next = { ...p, base, stall, stage: 1 as Stage }
    return { next, change: +(base - base0).toFixed(2), boChange: 0, advanced: lift !== 'D', newCycle: false }
  },
  advance: (lift, p) => (lift === 'D' ? same(p) : moved({ ...p, stage: (p.stage >= 3 ? 1 : p.stage + 1) as Stage })),
  heavy: (p) => p.stage === 3,
  baseLabel: () => L('강도일 목표', 'Intensity-day target'),
}

// ───────── 중급: Wendler 5/3/1 (트레이닝 맥스 × 주차별 %) ─────────
const W531: Record<1 | 2 | 3 | 4, [number, number][]> = {
  1: [
    [0.65, 5],
    [0.75, 5],
    [0.85, 5],
  ],
  2: [
    [0.7, 3],
    [0.8, 3],
    [0.9, 3],
  ],
  3: [
    [0.75, 5],
    [0.85, 3],
    [0.95, 1],
  ],
  4: [
    [0.4, 5],
    [0.5, 5],
    [0.6, 5],
  ],
}
const tmOf = (p: LiftProgress, step: number) => p.tm ?? roundDown(p.oneRM * 0.9, step)
const p531: Def = {
  id: '531',
  level: 1,
  rec: false,
  name: () => 'Wendler 5/3/1',
  desc: () => L('트레이닝 맥스(1RM의 90%) 기준으로 4주씩 돌아요. 주마다 마지막 세트는 암렙이고, 보조 세트는 메뉴에서 FSL(5×5) · BBB(5×10) · 없음 중에 골라요.', 'Runs in 4-week waves off a training max (90% of 1RM). Last set each week is AMRAP; pick the supplemental work in Menu: FSL (5×5), BBB (5×10) or none.'),
  flow: () => L('1주 5+ → 2주 3+ → 3주 1+ → 디로드', 'Wk1 5+ → Wk2 3+ → Wk3 1+ → deload'),
  phases: () => [
    { n: 1, label: L('1주', 'Wk 1'), sub: '5+' },
    { n: 2, label: L('2주', 'Wk 2'), sub: '3+' },
    { n: 3, label: L('3주', 'Wk 3'), sub: '1+' },
    { n: 4, label: L('디로드', 'Deload'), sub: '5' },
  ],
  testStage: null,
  canAdvance: true,
  advanceLabel: () => L('다음 주로', 'Next week'),
  nextWord: () => L('다음 주', 'Next week'),
  init: (_l, oneRM, step) => ({ oneRM, stage: 1, stall: 0, tm: roundDown(oneRM * 0.9, step), fail: false, top: 0, backoff: 0 }),
  rebase: (_l, p, oneRM, step) => ({ ...p, oneRM, tm: roundDown(oneRM * 0.9, step) }),
  sets: (_l, p, step) => {
    const tm = tmOf(p, step)
    const wk = W531[Math.min(4, p.stage) as 1 | 2 | 3 | 4]
    const main: WorkSet[] = wk.map(([pct, reps], i) => ({ type: i === 2 && p.stage < 4 ? 'A' : 'T', weight: roundDown(tm * pct, step), reps, rpe: false }))
    // 보조 세트: FSL(첫 세트 무게로 5×5) · BBB(TM 50%로 5×10) · 없음
    const sup = p.sup ?? 'fsl'
    const bo = p.stage >= 4 || sup === 'none' ? [] : sup === 'bbb' ? rep(5, { type: 'B', weight: roundDown(tm * 0.5, step), reps: 10, rpe: false }) : rep(5, { type: 'B', weight: main[0].weight, reps: 5, rpe: false })
    return [...main, ...bo]
  },
  after: (lift, p, done, step) => {
    if (!anyDone(done)) return same(p)
    let fail = p.fail ?? false
    if (p.stage === 3) {
      const a = done.find((r) => r.type === 'A')
      fail = !a || !a.done || a.reps < 1 || a.rpe === 'fail'
    }
    return p531.advance(lift, { ...p, fail }, step)
  },
  advance: (lift, p, step) => {
    if (p.stage < 4) return moved({ ...p, stage: (p.stage + 1) as Stage })
    // 4주가 끝나면 새 사이클: TM을 올린다 (3주차 암렙을 못 했으면 10% 내림)
    const tm0 = tmOf(p, step)
    const tm = p.fail ? roundDown(tm0 * 0.9, step) : add(tm0, incOf(lift, step), step)
    return { next: { ...p, stage: 1, tm, fail: false }, change: 0, boChange: 0, advanced: true, newCycle: true }
  },
  heavy: () => false,
}

// ───────── 중급: Candito 6주 (주마다 목적이 바뀌는 블록) ─────────
// 1주 근지구력 → 2주 근비대 → 3주 선형 강도 → 4주 고중량 적응 → 5주 최대 근력 → 6주 테스트
type CWeek = { pct: number; sets: number; dSets: number; reps: number; amrap?: boolean; speed?: number }
const CW: Record<1 | 2 | 3 | 4 | 5, CWeek> = {
  1: { pct: 0.8, sets: 4, dSets: 2, reps: 6 },
  2: { pct: 0.825, sets: 3, dSets: 2, reps: 8, amrap: true },
  3: { pct: 0.875, sets: 3, dSets: 2, reps: 4, amrap: true },
  4: { pct: 0.9, sets: 2, dSets: 2, reps: 3, speed: 3 },
  5: { pct: 0.95, sets: 1, dSets: 1, reps: 1, amrap: true },
}
const cBase = (p: LiftProgress) => p.base ?? p.oneRM
const candito: Def = {
  id: 'candito',
  level: 1,
  rec: false,
  name: () => L('Candito 6주', 'Candito 6 Week'),
  desc: () =>
    L(
      '주마다 목적이 바뀌어요: 근지구력 → 근비대 → 선형 강도 → 고중량 적응 → 최대 근력 → 테스트. 3주차에 모든 세트 6회를 하면 기준을 2.5% 올리고, 정한 횟수를 못 채우면 2.5% 내려요.',
      'Each week has its own goal: conditioning → hypertrophy → linear max → heavy acclimation → max strength → test. Hit 6 reps on every week-3 set and the base goes up 2.5%; miss a required rep and it drops 2.5%.',
    ),
  flow: () => L('6×4 → 8×3+ → 4~6×3 → 3×2 → 1~4 → TEST', '4×6 → 3×8+ → 3×4-6 → 2×3 → 1-4 → Test'),
  phases: (lift) => {
    const s = (w: 1 | 2 | 3 | 4 | 5) => (lift === 'D' ? CW[w].dSets : CW[w].sets)
    return [
      { n: 1, label: L('1주', 'Wk 1'), sub: `${s(1)}×6` },
      { n: 2, label: L('2주', 'Wk 2'), sub: `${s(2)}×8+` },
      { n: 3, label: L('3주', 'Wk 3'), sub: `${s(3)}×4+` },
      { n: 4, label: L('4주', 'Wk 4'), sub: `${s(4)}×3` },
      { n: 5, label: L('5주', 'Wk 5'), sub: '1~4' },
      { n: 6, label: L('1회', '1RM'), test: true },
    ]
  },
  testStage: 6,
  canAdvance: true,
  advanceLabel: () => L('다음 주로', 'Next week'),
  nextWord: () => L('다음 주', 'Next week'),
  init: (_l, oneRM) => ({ oneRM, stage: 1, stall: 0, base: oneRM, top: 0, backoff: 0 }),
  rebase: (_l, p, oneRM) => ({ ...p, oneRM, base: oneRM }),
  sets: (lift, p, step) => {
    const w = CW[Math.min(5, p.stage) as 1 | 2 | 3 | 4 | 5]
    const n = lift === 'D' ? w.dSets : w.sets
    const wt = pctOf(cBase(p), w.pct, step)
    const main = Array.from({ length: n }, (_, i): WorkSet => ({ type: w.amrap && i === n - 1 ? 'A' : 'T', weight: wt, reps: w.reps, rpe: !w.amrap && i === n - 1 }))
    // 4주차: 무거운 세트 뒤 70%로 빠르게 3×3
    const speed = w.speed ? rep(lift === 'D' ? 2 : w.speed, { type: 'N', weight: pctOf(cBase(p), 0.7, step), reps: 3, rpe: false }) : []
    return [...main, ...speed]
  },
  after: (_l, p, done) => {
    if (!anyDone(done)) return same(p)
    const base0 = cBase(p)
    const w = CW[Math.min(5, p.stage) as 1 | 2 | 3 | 4 | 5]
    let base = base0
    const main = work(done).filter((r) => r.type !== 'N')
    if (!allMade(main, w.reps)) base = +(base0 * 0.975).toFixed(2)
    else if (p.stage === 3 && main.every((r) => solo(r) >= 6)) base = +(base0 * 1.025).toFixed(2)
    const next = { ...p, base, stage: Math.min(6, p.stage + 1) as Stage }
    return { next, change: 0, boChange: 0, advanced: true, newCycle: false }
  },
  advance: (_l, p) => moved({ ...p, stage: Math.min(6, p.stage + 1) as Stage }),
  heavy: (p) => p.stage >= 4,
  baseLabel: () => L('기준 1RM', 'Base 1RM'),
}

// ───────── 중급: ST LOG 기본 (탑세트 + 백오프, RPE) ─────────
const stlog: Def = {
  id: 'stlog',
  level: 1,
  rec: true,
  name: () => L('ST LOG 기본', 'ST LOG Classic'),
  desc: () => L('탑세트 하나와 백오프. 세트가 끝나면 RPE만 고르면 다음 무게를 앱이 정해요.', 'One top set plus back-offs. Just pick an RPE and the app sets your next weights.'),
  flow: () => L('근비대 → 5회 → 3회 → 2회 → 테스트', 'Hypertrophy → 5s → 3s → 2s → test'),
  phases: (lift) => [
    { n: 0, label: L(`${STAGES[0].topReps[lift]}회`, `${STAGES[0].topReps[lift]}s`), sub: L('근비대', 'Hyp') },
    { n: 1, label: L('5회', '5s') },
    { n: 2, label: L('3회', '3s') },
    { n: 3, label: L('2회', '2s') },
    { n: 4, label: L('1회', '1RM'), test: true },
  ],
  testStage: 4,
  canAdvance: true,
  advanceLabel: () => L('다음 단계로', 'Next stage'),
  // 새 사이클(첫 시작·테스트 뒤)만 근비대부터. 이미 1~3단계인 사이클은 그대로 이어간다
  init: (_l, oneRM, step) => newCycle(oneRM, step),
  rebase: (_l, p, oneRM, step) => ({ ...p, oneRM, ...(p.stage < 4 ? stagePrescription(oneRM, p.stage as WorkStage, step) : {}) }),
  sets: (lift, p) => {
    const c = STAGES[Math.min(3, p.stage) as WorkStage]
    if (p.stage === 0) return rep(HYP_SETS, { type: 'M', weight: p.top, reps: c.topReps[lift], rpe: true })
    return [{ type: 'T', weight: p.top, reps: c.topReps[lift], rpe: true }, ...rep(c.boSets, { type: 'B', weight: p.backoff, reps: c.boReps[lift], rpe: true })]
  },
  after: (_l, p, done, step, hypMax) => {
    const top = lastRpe(done, p.stage === 0 ? 'M' : 'T')
    if (!top || top.rpe === undefined) return same(p)
    const bo = lastRpe(done, 'B')
    const r = nextAfterSession(p, { topWeight: top.weight, topRpe: top.rpe, boWeight: bo?.weight ?? p.backoff, boRpe: bo?.rpe ?? 9 }, step, hypMax)
    return { next: r.next, change: r.topChange, boChange: bo ? r.boChange : 0, advanced: r.advanced, newCycle: false }
  },
  advance: (_l, p, step) => moved(advanceStage(p, step)),
  heavy: (p) => p.stage >= 3,
  topSet: true,
}

// ───────── 고급: Sheiko (중강도 피라미드, 1RM % 고정, 고빈도) ─────────
// [1RM 비율, 횟수, 세트] 파동. 같은 줄 안에서 A·B 날을 번갈아 한다.
type Wave = [number, number, number][]
const SH: Record<1 | 2 | 3, [Wave, Wave]> = {
  1: [
    [
      [0.65, 4, 1],
      [0.7, 3, 2],
      [0.75, 3, 4],
    ],
    [
      [0.65, 5, 1],
      [0.75, 4, 1],
      [0.8, 3, 4],
    ],
  ],
  2: [
    [
      [0.7, 3, 1],
      [0.8, 3, 2],
      [0.85, 2, 4],
    ],
    [
      [0.7, 3, 1],
      [0.8, 2, 2],
      [0.85, 2, 2],
      [0.9, 1, 2],
    ],
  ],
  3: [
    [
      [0.7, 3, 1],
      [0.8, 2, 1],
      [0.9, 1, 2],
      [0.8, 3, 2],
    ],
    [
      [0.7, 3, 1],
      [0.8, 2, 2],
      [0.85, 1, 2],
    ],
  ],
}
/** 줄마다 세션 수 */
const SH_N: Record<1 | 2 | 3, number> = { 1: 4, 2: 4, 3: 2 }
const shStage = (p: LiftProgress) => Math.min(3, p.stage) as 1 | 2 | 3
const sheiko: Def = {
  id: 'sheiko',
  level: 2,
  rec: false,
  name: () => 'Sheiko',
  desc: () =>
    L(
      '1RM의 65~85%로 여러 번 나눠 올라가는 피라미드 세트를 자주 해요. 90% 이상은 드물게만. 무게는 1RM 비율로 고정이고, 준비 → 강화 → 피킹을 마치면 테스트해요.',
      'Frequent pyramid sets mostly at 65–85% of 1RM, with 90%+ only rarely. Loads are fixed percentages; finish prep → build → peak, then test.',
    ),
  flow: () => L('준비 4회 → 강화 4회 → 피킹 2회 → TEST', 'Prep ×4 → Build ×4 → Peak ×2 → Test'),
  phases: () => [
    { n: 1, label: L('준비', 'Prep'), sub: '65~80%' },
    { n: 2, label: L('강화', 'Build'), sub: '70~90%' },
    { n: 3, label: L('피킹', 'Peak'), sub: '~90%' },
    { n: 4, label: L('1회', '1RM'), test: true },
  ],
  testStage: 4,
  canAdvance: true,
  advanceLabel: () => L('다음 단계로', 'Next stage'),
  init: (_l, oneRM) => ({ oneRM, stage: 1, stall: 0, count: 0, top: 0, backoff: 0 }),
  rebase: (_l, p, oneRM) => ({ ...p, oneRM }),
  sets: (lift, p, step) => {
    const waves = SH[shStage(p)][(p.count ?? 0) % 2]
    const heavyIdx = waves.reduce((m, w, i) => (w[0] > waves[m][0] ? i : m), 0)
    return waves.flatMap(([pct, reps, n], wi) => {
      // 데드는 세트를 절반으로
      const k = lift === 'D' ? Math.max(1, Math.ceil(n / 2)) : n
      return Array.from({ length: k }, (_, i): WorkSet => ({ type: 'T', weight: pctOf(p.oneRM, pct, step), reps, rpe: wi === heavyIdx && i === k - 1 }))
    })
  },
  after: (_l, p, done) => {
    if (!anyDone(done)) return same(p)
    const count = (p.count ?? 0) + 1
    if (p.stage < 4 && count >= SH_N[shStage(p)]) return moved({ ...p, stage: (p.stage + 1) as Stage, count: 0 })
    return { ...same({ ...p, count }), advanced: true }
  },
  advance: (_l, p) => moved({ ...p, stage: Math.min(4, p.stage + 1) as Stage, count: 0 }),
  heavy: () => false,
  warmFirst: true,
  today: (_l, p) => (p.stage >= 4 ? '' : L(`${(p.count ?? 0) + 1}/${SH_N[shStage(p)]}회차`, `Day ${(p.count ?? 0) + 1}/${SH_N[shStage(p)]}`)),
}

// ───────── 고급: Conjugate / Westside (ME · DE 번갈아) ─────────
const DE: Record<Big3, { sets: number; reps: number; wave: number[] }> = {
  S: { sets: 10, reps: 2, wave: [0.5, 0.55, 0.6] },
  B: { sets: 9, reps: 3, wave: [0.5, 0.5, 0.5] },
  D: { sets: 8, reps: 1, wave: [0.6, 0.65, 0.7] },
}
const ME_STEP: Record<string, number> = { 6: 2, 7: 2, 8: 2, 9: 1, 9.5: 0, 10: 0, fail: -1 }
/** ME 변형 종목 (id는 exercises.json). ratio: 본 종목 1RM 대비 처음 목표 */
export interface Variant {
  id: string
  ko: string
  en: string
  ratio: number
}
const v = (id: string, ko: string, en: string, ratio: number): Variant => ({ id, ko, en, ratio })
/** ME 날마다 다음 변형으로 (DE 3주 파동과 같이 3주에 한 바퀴) */
export const VARIANTS: Record<Big3, Variant[]> = {
  S: [v('Box_Squat', '박스 스쿼트', 'Box squat', 0.95), v('Front_Barbell_Squat', '프론트 스쿼트', 'Front squat', 0.8), v('Good_Morning', '굿모닝', 'Good morning', 0.55)],
  B: [v('Floor_Press', '플로어 프레스', 'Floor press', 0.9), v('Board_Press', '보드 프레스', 'Board press', 0.95), v('Close-Grip_Barbell_Bench_Press', '클로즈그립 벤치', 'Close-grip bench', 0.9)],
  D: [v('Rack_Pulls', '랙 풀', 'Rack pull', 1), v('Deficit_Deadlift', '디피싯 데드', 'Deficit deadlift', 0.9), v('Sumo_Deadlift', '스모 데드', 'Sumo deadlift', 0.95)],
}
const varAt = (lift: Big3, n: number) => VARIANTS[lift][n % VARIANTS[lift].length]
/** n번째 ME 변형의 목표 싱글: 지난번 그 변형 결과, 처음이면 1RM 90% × 비율 */
const meTarget = (lift: Big3, p: LiftProgress, n: number, step: number) => {
  const x = varAt(lift, n)
  return p.me?.[x.id] ?? pctOf(p.oneRM, 0.9 * x.ratio, step)
}
const conjugate: Def = {
  id: 'conjugate',
  level: 2,
  rec: false,
  name: () => 'Conjugate (Westside)',
  desc: () =>
    L(
      'ME 날은 매주 바뀌는 변형 종목(박스 스쿼트·플로어 프레스·랙 풀 등)으로 그날 최고 싱글까지, DE 날은 50~60%로 빠르게 여러 세트. DE 무게는 3주 파동으로 올라가요. 원래는 DE에 밴드·체인을 걸어요.',
      'Max-effort days work up to a top single on a variation that changes weekly (box squat, floor press, rack pull…); dynamic-effort days do fast sets at 50–60% in a 3-week wave. The original adds bands/chains on DE.',
    ),
  flow: () => L('ME 싱글 ↔ DE 스피드 세트', 'ME single ↔ DE speed sets'),
  phases: (lift) => [
    { n: 1, label: 'ME', sub: L('싱글', 'Single') },
    { n: 2, label: 'DE', sub: `${DE[lift].sets}×${DE[lift].reps}` },
  ],
  testStage: null,
  canAdvance: true,
  advanceLabel: () => L('다음 날로', 'Next day'),
  nextWord: () => L('다음 날', 'Next day'),
  init: (l, oneRM, step) => {
    const base = meTarget(l, { oneRM } as LiftProgress, 0, step)
    return { oneRM, stage: 1, stall: 0, count: 0, base, top: base, backoff: base }
  },
  // 1RM을 직접 바꾸면 변형 목표도 새 1RM 기준으로
  rebase: (l, p, oneRM, step) => ({ ...p, oneRM, me: undefined, base: meTarget(l, { ...p, oneRM, me: undefined }, p.count ?? 0, step) }),
  sets: (lift, p, step) => {
    if (p.stage === 1) return [{ type: 'T', weight: meTarget(lift, p, p.count ?? 0, step), reps: 1, rpe: true }]
    const d = DE[lift]
    return rep(d.sets, { type: 'N', weight: pctOf(p.oneRM, d.wave[(p.count ?? 0) % 3], step), reps: d.reps, rpe: false })
  },
  after: (lift, p, done, step) => {
    if (!anyDone(done)) return same(p)
    const n = p.count ?? 0
    if (p.stage === 1) {
      // 오늘 변형의 다음 목표를 기억하고, ME 목표(base)는 다음 ME 변형 것으로
      const t = lastRpe(done, 'T')
      const w0 = meTarget(lift, p, n, step)
      const w = t && t.rpe !== undefined ? add(t.weight, (ME_STEP[String(t.rpe)] ?? 0) * step, step) : w0
      const me = { ...p.me, [varAt(lift, n).id]: w }
      return { next: { ...p, me, base: meTarget(lift, { ...p, me }, n + 1, step), stage: 2 }, change: +(w - w0).toFixed(2), boChange: 0, advanced: true, newCycle: false }
    }
    return moved({ ...p, stage: 1, count: n + 1 })
  },
  advance: (_l, p) => moved(p.stage === 1 ? { ...p, stage: 2 } : { ...p, stage: 1, count: (p.count ?? 0) + 1 }),
  heavy: (p) => p.stage === 1,
  topSet: true,
  variant: (lift, p) => (p.stage === 1 ? varAt(lift, p.count ?? 0) : null),
  today: (lift, p) => (p.stage === 1 ? L(varAt(lift, p.count ?? 0).ko, varAt(lift, p.count ?? 0).en) : p.stage === 2 ? L(`파동 ${((p.count ?? 0) % 3) + 1}주 · ${Math.round(DE[lift].wave[(p.count ?? 0) % 3] * 100)}%`, `Wave wk ${((p.count ?? 0) % 3) + 1} · ${Math.round(DE[lift].wave[(p.count ?? 0) % 3] * 100)}%`) : ''),
  baseLabel: () => L('ME 목표', 'ME target'),
}

// ───────── 고급: RTS / DUP 블록 (RPE 탑세트 + 백오프, 날마다 목적이 다름) ─────────
// 블록: 근비대 → 근력 → 피킹 → 테스트. 블록 안에서 볼륨일 · 파워일 · 근력일을 돌아가며.
type RDay = { reps: number; at: number; bo: number; boReps: number; drop: number } | { power: true; sets: number; reps: number }
const RTS: Record<1 | 2 | 3, [RDay, RDay, RDay]> = {
  1: [
    { reps: 8, at: 8, bo: 3, boReps: 8, drop: 0.15 },
    { power: true, sets: 3, reps: 4 },
    { reps: 6, at: 8, bo: 2, boReps: 6, drop: 0.1 },
  ],
  2: [
    { reps: 5, at: 8, bo: 3, boReps: 5, drop: 0.15 },
    { power: true, sets: 4, reps: 3 },
    { reps: 3, at: 9, bo: 2, boReps: 3, drop: 0.1 },
  ],
  3: [
    { reps: 3, at: 8, bo: 2, boReps: 3, drop: 0.1 },
    { power: true, sets: 3, reps: 2 },
    { reps: 1, at: 9, bo: 2, boReps: 2, drop: 0.1 },
  ],
}
const RTS_N: Record<1 | 2 | 3, number> = { 1: 6, 2: 6, 3: 3 }
const RTS_DAY = () => [L('볼륨일', 'Volume day'), L('파워일', 'Power day'), L('근력일', 'Strength day')]
const rStage = (p: LiftProgress) => Math.min(3, p.stage) as 1 | 2 | 3
const rDay = (p: LiftProgress) => RTS[rStage(p)][(p.count ?? 0) % 3]
const rts: Def = {
  id: 'rts',
  level: 2,
  rec: true,
  name: () => L('RTS / DUP 블록', 'RTS / DUP Block'),
  desc: () =>
    L(
      '목표 RPE에 맞춘 탑세트 하나를 하고, 그 무게에서 10~15% 내려 백오프를 해요. 볼륨일 · 파워일 · 근력일을 돌아가며, 탑세트 RPE로 추정 1RM을 고쳐 다음 무게를 정해요.',
      'One top set to a target RPE, then back-offs 10–15% lighter. Rotates volume, power and strength days, and updates your estimated max from each top set.',
    ),
  flow: () => L('근비대 → 근력 → 피킹 → TEST', 'Hypertrophy → Strength → Peak → Test'),
  phases: () => [
    { n: 1, label: L('비대', 'Hyp.'), sub: '8·6' },
    { n: 2, label: L('근력', 'Str.'), sub: '5·3' },
    { n: 3, label: L('피킹', 'Peak'), sub: '3·1' },
    { n: 4, label: L('1회', '1RM'), test: true },
  ],
  testStage: 4,
  canAdvance: true,
  advanceLabel: () => L('다음 단계로', 'Next stage'),
  init: (_l, oneRM) => ({ oneRM, stage: 1, stall: 0, count: 0, base: oneRM, top: 0, backoff: 0 }),
  rebase: (_l, p, oneRM) => ({ ...p, oneRM, base: oneRM }),
  sets: (lift, p, step) => {
    const est = p.base ?? p.oneRM
    const d = rDay(p)
    if ('power' in d) return rep(d.sets, { type: 'N', weight: loadAt(est, d.reps, 6, step), reps: d.reps, rpe: false, at: 6 })
    const top = loadAt(est, d.reps, d.at, step)
    const n = lift === 'D' ? Math.max(1, d.bo - 1) : d.bo
    return [{ type: 'T', weight: top, reps: d.reps, rpe: true, at: d.at }, ...rep(n, { type: 'B', weight: pctOf(top, 1 - d.drop, step), reps: d.boReps, rpe: true, at: d.at })]
  },
  after: (_l, p, done) => {
    if (!anyDone(done)) return same(p)
    const est0 = p.base ?? p.oneRM
    const t = lastRpe(done, 'T')
    let est = est0
    if (t && t.rpe === 'fail') est = +(est0 * 0.975).toFixed(1)
    else if (t && t.rpe !== undefined) est = e1rm(t.weight, t.reps, t.rpe) ?? est0
    const count = (p.count ?? 0) + 1
    const next = p.stage < 4 && count >= RTS_N[rStage(p)] ? { ...p, base: est, stage: (p.stage + 1) as Stage, count: 0 } : { ...p, base: est, count }
    return { next, change: 0, boChange: 0, advanced: true, newCycle: false }
  },
  advance: (_l, p) => moved({ ...p, stage: Math.min(4, p.stage + 1) as Stage, count: 0 }),
  heavy: (p) => p.stage >= 2,
  topSet: true,
  today: (_l, p) => (p.stage >= 4 ? '' : RTS_DAY()[(p.count ?? 0) % 3]),
  baseLabel: () => L('추정 1RM', 'Est. max'),
}

// ───────── 자유 기록 (프로그램 없이): 지난번 가장 무거운 본세트 무게만 기억, 자동 증량 없음 ─────────
// shortcut: 다음 처방은 늘 그 무게 3×5. 지난번 세트 구성을 그대로 불러오길 원하면 세션 기록에서 세트를 복사
const free: Def = {
  id: 'free',
  level: 0,
  rec: false,
  name: () => L('자유 기록', 'Free logging'),
  desc: () => L('프로그램 없이 내가 정한 무게로 기록해요. 지난번 가장 무거운 본세트 무게를 기억해 다음에 보여줘요.', 'Log your own weights without a program. The heaviest work set from last time is shown next time.'),
  flow: () => L('지난번 무게 그대로', 'Last weight carries over'),
  phases: () => [{ n: 1, label: L('자유', 'Free') }],
  testStage: null,
  canAdvance: false,
  advanceLabel: () => '',
  init: (_l, oneRM, step) => {
    const top = pctOf(oneRM, 0.7, step)
    return { oneRM, stage: 1, stall: 0, top, backoff: top }
  },
  rebase: (_l, p, oneRM) => ({ ...p, oneRM }),
  sets: (_l, p) => rep(3, { type: 'N', weight: p.top, reps: 5, rpe: false }),
  after: (_l, p, done) => {
    const w = work(done).filter((r) => r.done)
    if (!w.length) return same(p)
    const top = Math.max(...w.map((r) => r.weight))
    return { next: { ...p, top, backoff: top }, change: +(top - p.top).toFixed(2), boChange: 0, advanced: false, newCycle: false }
  },
  advance: (_l, p) => same(p),
  heavy: () => false,
}

/** OHP가 메인 종목인 프로그램: Starting Strength · StrongLifts · GZCLP(T1) · Texas · 5/3/1 */
export const PROGRAMS: Program[] = [
  wrap(ss, true),
  wrap(linear, true),
  wrap(gzclp, true),
  wrap(texas, true),
  wrap(p531, true),
  wrap(candito, false),
  wrap(stlog, false),
  wrap(sheiko, false),
  wrap(conjugate, false),
  wrap(rts, false),
  wrap(free, true),
]
/**
 * 종목별 주당 권장 횟수 (B · D · S · OHP 순, null = 이 프로그램은 OHP 처방 없음)
 * 원래 프로그램 기준이되, 이 앱이 한 세션 = 한 줄로 세는 프로그램(Candito·ST LOG 기본)은 앱 기준
 */
export const WEEK_FREQ: Record<ProgramId, [number, number, number, number | null]> = {
  ss: [1.5, 1.5, 3, 1.5], // A/B 번갈아: 스쿼트 매번, 벤치·OHP·데드는 번갈아
  linear: [1.5, 1.5, 3, 1.5], // StrongLifts A/B
  gzclp: [1, 1, 1, 1], // T1 기준 (T2는 보조 운동으로)
  texas: [1.5, 1, 3, 1.5], // 스쿼트 볼륨·회복·강도, 벤치·OHP 번갈아, 데드 주 1회
  '531': [1, 1, 1, 1], // 주 4일, 하루 한 종목
  candito: [1, 1, 1, null], // 앱은 한 세션 = 한 주
  stlog: [1, 1, 1, null], // 종목별 주 1회 권장
  sheiko: [2, 1, 2, null], // 벤치·스쿼트 자주, 데드 적게
  conjugate: [2, 2, 2, null], // ME 1 + DE 1
  rts: [3, 2, 3, null], // 볼륨·파워·근력일
  free: [0, 0, 0, null], // 정해진 횟수 없음 (볼륨 세트로 바뀌지 않게 0)
}

/** 이 프로그램에서 종목의 주당 횟수 (OHP 처방 없으면 null) */
export const weekFreqOf = (id: ProgramId, lift: LiftKey) => WEEK_FREQ[id][(['B', 'D', 'S', 'O'] as LiftKey[]).indexOf(lift)]

/** 볼륨 세트: 지금 처방의 백오프만 (없으면 1RM 70% × 5 × 3). 주 1회 종목을 그 주에 한 번 더 할 때 */
export function volumeSets(prog: Program, lift: LiftKey, p: LiftProgress, step: number): WorkSet[] {
  const b = atTest(prog, p) ? [] : prog.sets(lift, p, step).filter((x) => x.type === 'B')
  return b.length ? b.map((x) => ({ type: 'B', weight: x.weight, reps: x.reps, rpe: false })) : rep(3, { type: 'B', weight: pctOf(p.oneRM, 0.7, step), reps: 5, rpe: false })
}

/** 예전 프로그램 id → 지금 id (저장된 기록·설정용) */
const OLD: Record<string, ProgramId> = { rpe1: 'rts', block6: 'candito' }
export const normProgram = (id?: string): ProgramId | undefined => (id ? (OLD[id] ?? (PROGRAMS.some((x) => x.id === id) ? (id as ProgramId) : undefined)) : undefined)
export const programOf = (id?: string): Program => PROGRAMS.find((x) => x.id === normProgram(id)) ?? (PROGRAMS.find((x) => x.id === 'stlog') as Program)
export const byLevel = (lv: Level) => PROGRAMS.filter((x) => x.level === lv && x.id !== 'free')
export const levelName = (lv: Level) => [L('초급', 'Novice'), L('중급', 'Intermediate'), L('고급', 'Advanced')][lv]
export const levelHint = (lv: Level) =>
  [L('3대를 해본 지 6개월 미만', 'Under 6 months of lifting'), L('6개월~2년, 매번 증량이 어려워졌을 때', '6 months–2 years, when adding weight every time gets hard'), L('2년 이상', 'Over 2 years')][lv]

export type Sex = 'm' | 'f'
/** 3대 합계 ÷ 체중으로 추천 수준 (남성 3.5·5배, 여성 2.5·3.75배) */
export function recommendLevel(total: number, bodyweight: number, sex: Sex): Level {
  const r = bodyweight > 0 ? total / bodyweight : 0
  const [a, b] = sex === 'f' ? [2.5, 3.75] : [3.5, 5]
  return r < a ? 0 : r < b ? 1 : 2
}

/** 오늘 1RM 테스트 날인지 */
export const atTest = (prog: Program, p: LiftProgress) => prog.testStage !== null && p.stage === prog.testStage

/** 대표(가장 무거운) 처방 세트 */
export function mainSet(prog: Program, lift: LiftKey, p: LiftProgress, step: number): WorkSet | null {
  if (atTest(prog, p)) return null
  const s = prog.sets(lift, p, step)
  return s.reduce<WorkSet | null>((m, x) => (!m || x.weight > m.weight ? x : m), null)
}

/** "3" / "3+" / "3 @8" */
export const repsText = (s: WorkSet) => `${s.reps}${s.type === 'A' ? '+' : ''}${s.at !== undefined ? ` @${s.at}` : ''}`

/** 오늘 처방 이름: 줄 이름 + 같은 줄 안의 날 (예: 근력 5·3 · 파워일) */
export function todayTitle(prog: Program, lift: LiftKey, p: LiftProgress): string {
  const d = prog.today?.(lift, p)
  return d ? `${phaseTitle(prog, lift, p.stage)} · ${d}` : phaseTitle(prog, lift, p.stage)
}

/** 화면에 보여줄 대표 무게(top)·백오프(backoff)를 처방에 맞춘다 */
export function withMain(prog: Program, lift: LiftKey, p: LiftProgress, step: number): LiftProgress {
  if (atTest(prog, p)) return p
  const s = prog.sets(lift, p, step)
  const m = mainSet(prog, lift, p, step)
  const bo = s.find((x) => x.type === 'B')
  return { ...p, top: m?.weight ?? p.top, backoff: bo?.weight ?? m?.weight ?? p.backoff }
}

/** 원판 단위가 바뀌었을 때 지금 처방을 새 단위로 내림 */
export function toPlate(prog: Program, lift: LiftKey, p: LiftProgress, step: number): LiftProgress {
  const q = { ...p, top: roundDown(p.top, step), backoff: roundDown(p.backoff, step), ...(p.tm !== undefined ? { tm: roundDown(p.tm, step) } : {}), ...(p.base !== undefined ? { base: roundDown(p.base, step) } : {}) }
  return withMain(prog, lift, q, step)
}

/** 줄 이름 (기록·결과 화면 부제목용) */
export function phaseTitle(prog: Program, lift: LiftKey, stage: number): string {
  const ph = prog.phases(lift).find((x) => x.n === stage)
  if (!ph) return ''
  if (ph.test) return L('1RM 테스트', '1RM test')
  if (prog.id === 'stlog') {
    const reps = STAGES[Math.min(3, stage) as WorkStage].topReps[asBig3(lift)]
    if (stage === 0) return L(`근비대 · ${reps}회 탑`, `Hypertrophy · Top ${reps}`)
    return L(`${stage}단계 · ${reps}회 탑`, `Stage ${stage} · Top ${reps}`)
  }
  return ph.sub ? `${ph.label} ${ph.sub}` : ph.label
}

/** 세션 추정 1RM: RPE 있는 탑세트, 없으면 암렙 세트 */
export function sessionE1rm(sets: DoneSet[]): number | null {
  const top = [...sets].reverse().find((r) => r.done && (r.type === 'T' || r.type === 'M') && r.rpe !== undefined && r.rpe !== 'skip')
  if (top && top.rpe === 'fail') {
    // 실패: 실제로 든 개수가 있으면 그 개수를 한계(RPE 10)로 본다
    if (top.got) return e1rm(top.weight, top.got, 10)
  } else if (top && top.rpe !== undefined) return e1rm(top.weight, top.reps, top.rpe)
  const a = [...sets].reverse().find((r) => r.done && r.type === 'A' && r.reps > 0 && r.rpe !== 'fail')
  return a ? e1rm(a.weight, a.reps, 10) : null
}

/** RPE가 없는 기록: 세트마다 끝까지 한 것(RPE 10)으로 보고 가장 큰 추정치 */
export function roughE1rm(sets: DoneSet[]): number | null {
  let best: number | null = null
  for (const r of sets) {
    if (r.type === 'W' || !r.done) continue
    const reps = r.rpe === 'fail' ? (r.got ?? 0) : solo(r)
    const e = reps > 0 ? e1rm(r.weight, reps, 10) : null
    if (e !== null && (best === null || e > best)) best = e
  }
  return best
}

/** 저장된 세션 추정 1RM을 지금 공식으로 다시 계산 (예전 공식으로 저장된 기록·다른 기기 기록 맞춤) */
/** 노기어 무게 = 처방의 95% */
export const NOGEAR = 0.95

export function recalcE1rm<T extends { sets: DoneSet[]; e1rm: number | null; variant?: string; ng?: boolean }>(ss: T): T {
  // 변형 종목·노기어 기록은 본 종목 추정 1RM에 안 넣는다
  if (ss.variant || ss.ng) return ss.e1rm === null ? ss : { ...ss, e1rm: null }
  const e = sessionE1rm(ss.sets) ?? (ss.e1rm !== null ? roughE1rm(ss.sets) : null)
  return e === ss.e1rm ? ss : { ...ss, e1rm: e }
}

/** 같은 종류·무게·횟수 세트를 묶는다 (예: 백오프 85 × 6 × 3) */
export function groupSets(sets: WorkSet[]): (WorkSet & { count: number })[] {
  const out: (WorkSet & { count: number })[] = []
  for (const s of sets) {
    const last = out[out.length - 1]
    if (last && last.type === s.type && last.weight === s.weight && last.reps === s.reps) last.count++
    else out.push({ ...s, count: 1 })
  }
  return out
}

/** 줄 짧은 이름 (결과 칩용): ST LOG 기본은 "2단계", 나머지는 "2주 3+" */
export function phaseChip(prog: Program, lift: LiftKey, stage: number): string {
  const ph = prog.phases(lift).find((x) => x.n === stage)
  if (!ph) return ''
  if (ph.test) return 'TEST'
  if (prog.id === 'stlog') return stage === 0 ? L('근비대', 'Hypertrophy') : L(`${stage}단계`, `Stage ${stage}`)
  return ph.sub ? `${ph.label} ${ph.sub}` : ph.label
}

/** 기록 한 줄 꼬리표: 디로드 / 자유 운동 / 프로그램 단계 */
export const sessionTag = (x: { deload: boolean; free?: boolean; vol?: boolean; program?: ProgramId; lift: LiftKey; stage: number; variant?: string; ng?: boolean }) =>
  x.deload ? L('디로드', 'Deload') : x.vol ? L('볼륨 세트', 'Volume sets') : x.free ? L('자유 운동', 'Free workout') : phaseTitle(programOf(x.program), x.lift, x.stage) + variantName(x) + (x.ng ? L(' · 노기어', ' · No gear') : '')
/** 기록에 남은 변형 종목 이름 (' · 박스 스쿼트') */
const variantName = (x: { lift: LiftKey; variant?: string }) => {
  const f = x.variant ? VARIANTS[asBig3(x.lift)].find((y) => y.id === x.variant) : undefined
  return f ? ` · ${L(f.ko, f.en)}` : ''
}
