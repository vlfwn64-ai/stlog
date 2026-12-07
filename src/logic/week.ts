// 요일 템플릿: 프로그램마다 훈련하는 날의 순서 (원래 프로그램의 주간 배치).
// 날짜에 묶지 않고, 이 프로그램으로 훈련한 날 수로 다음 날을 정한다 (주 2~4일 누구나 그대로 돌게).
import { L } from '../i18n'
import type { LiftKey, LiftProgress, Stage } from './program'
import type { ProgramId } from './programs'
import { programOf, withMain } from './programs'

export interface DaySlot {
  name: () => string
  lifts: LiftKey[]
  /** 이 날 종목별 처방 종류 (Texas: 1 볼륨 · 2 회복 · 3 강도, RTS: 0 볼륨 · 1 파워 · 2 근력) */
  kind?: Partial<Record<LiftKey, number>>
}
const d = (ko: string, en: string, lifts: LiftKey[], kind?: DaySlot['kind']): DaySlot => ({ name: () => L(ko, en), lifts, kind })

export const WEEK: Record<ProgramId, DaySlot[]> = {
  // 파워클린은 OHP 뒤, 로우는 벤치 뒤 '이어서 자유 훈련하기'에 자동으로 (accessory.ts)
  ss: [d('A날', 'Day A', ['S', 'B', 'D']), d('B날', 'Day B', ['S', 'O'])],
  linear: [d('A날', 'Day A', ['S', 'B']), d('B날', 'Day B', ['S', 'O', 'D'])],
  gzclp: [d('A1날', 'Day A1', ['S']), d('B1날', 'Day B1', ['O']), d('A2날', 'Day A2', ['B']), d('B2날', 'Day B2', ['D'])],
  // 벤치·OHP는 주마다 번갈아 2주가 한 바퀴. 벤치는 월 볼륨 → 금 강도 → 다음 주 수 회복, OHP는 수 회복 → 다음 주 월 볼륨 → 금 강도
  texas: [
    d('볼륨일', 'Volume day', ['S', 'B', 'D'], { S: 1, B: 1 }),
    d('회복일', 'Recovery day', ['S', 'O'], { S: 2, O: 2 }),
    d('강도일', 'Intensity day', ['S', 'B'], { S: 3, B: 3 }),
    d('볼륨일', 'Volume day', ['S', 'O', 'D'], { S: 1, O: 1 }),
    d('회복일', 'Recovery day', ['S', 'B'], { S: 2, B: 2 }),
    d('강도일', 'Intensity day', ['S', 'O'], { S: 3, O: 3 }),
  ],
  '531': [d('OHP날', 'Press day', ['O']), d('데드날', 'Deadlift day', ['D']), d('벤치날', 'Bench day', ['B']), d('스쿼트날', 'Squat day', ['S'])],
  candito: [d('스쿼트날', 'Squat day', ['S']), d('벤치날', 'Bench day', ['B']), d('데드날', 'Deadlift day', ['D'])],
  stlog: [d('스쿼트날', 'Squat day', ['S']), d('벤치날', 'Bench day', ['B']), d('데드날', 'Deadlift day', ['D'])],
  sheiko: [d('1일', 'Day 1', ['S', 'B']), d('2일', 'Day 2', ['B', 'D']), d('3일', 'Day 3', ['S'])],
  conjugate: [d('ME 하체', 'ME lower', ['S', 'D']), d('ME 상체', 'ME upper', ['B']), d('DE 하체', 'DE lower', ['S', 'D']), d('DE 상체', 'DE upper', ['B'])],
  // 자유 기록: 정해진 날이 없어서 모든 종목 (홈에 날 줄을 안 보이고, 달력 계획도 없음)
  free: [d('자유', 'Free', ['S', 'B', 'D', 'O'])],
  // 데드는 볼륨·근력일만 (파워일 건너뜀)
  rts: [
    d('볼륨일', 'Volume day', ['S', 'B', 'D'], { S: 0, B: 0, D: 0 }),
    d('파워일', 'Power day', ['S', 'B'], { S: 1, B: 1 }),
    d('근력일', 'Strength day', ['S', 'B', 'D'], { S: 2, B: 2, D: 2 }),
  ],
}

/**
 * 오늘 할 날: 이 프로그램으로 훈련한 날짜 수(같은 날은 하나) + shift.
 * 오늘 이미 훈련했으면 오늘 날을 그대로 보여준다.
 */
// shortcut: 한 날의 종목을 이틀에 나눠 하면 이틀로 센다. 불편하면 '다음 날로'(shift)로 맞추고, 잦으면 날마다 끝낸 종목을 저장
export function todaySlot(sessions: { date: string; program?: string; free?: boolean }[], prog: ProgramId, shift: number, today: string): { i: number; slot: DaySlot; started: boolean } {
  const dates = new Set(sessions.filter((x) => x.program === prog && !x.free).map((x) => x.date))
  const started = dates.has(today)
  const days = WEEK[prog]
  const n = dates.size - (started ? 1 : 0) + shift
  const i = ((n % days.length) + days.length) % days.length
  return { i, slot: days[i], started }
}

/** 프로그램별 기본 훈련 요일 (0 일 ~ 6 토). 설정에서 바꾸면 settings.trainDays */
export const TRAIN_DAYS: Record<ProgramId, number[]> = {
  ss: [1, 3, 5],
  linear: [1, 3, 5],
  gzclp: [1, 3, 5],
  texas: [1, 3, 5],
  '531': [1, 2, 4, 5],
  candito: [1, 3, 5],
  stlog: [1, 3, 5],
  sheiko: [1, 3, 5],
  conjugate: [1, 3, 5, 6],
  rts: [1, 3, 5],
  free: [],
}

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/**
 * 앞으로의 계획: 오늘(오늘 이미 했으면 내일)부터 until까지 훈련 요일마다 다음 날 종목.
 * 기록·'다음 날로'가 바뀌면 다시 계산되므로 늘 지금 상태 기준.
 */
export function planDates(
  sessions: { date: string; program?: string; free?: boolean; lift?: LiftKey }[],
  prog: ProgramId,
  shift: number,
  today: string,
  until: string,
  trainDays = TRAIN_DAYS[prog],
  /** 내 주간 표가 있으면 템플릿 대신 요일마다 그 종목 */
  custom?: WeekPlan,
): Map<string, LiftKey[]> {
  const { i, started } = todaySlot(sessions, prog, shift, today)
  const days = WEEK[prog]
  const out = new Map<string, LiftKey[]>()
  const [y, m, dd] = today.split('-').map(Number)
  const d = new Date(y, m - 1, dd + (started ? 1 : 0))
  for (let j = started ? i + 1 : i; ymd(d) <= until; d.setDate(d.getDate() + 1)) {
    if (custom) {
      if (custom[d.getDay()]?.length) out.set(ymd(d), contentAt(custom, d.getDay(), shift))
      continue
    }
    if (!trainDays.includes(d.getDay())) continue
    out.set(ymd(d), days[j++ % days.length].lifts)
  }
  if (custom) {
    // 계획에 없는 요일에 미리 한 종목은 그 뒤 한 주 안의 첫 계획에서 뺀다
    const from = plusDays(today, -6)
    for (const x of sessions) {
      if (!x.lift || x.free || x.program !== prog || x.date < from || x.date > today) continue
      const wd = new Date(x.date + 'T12:00:00').getDay()
      if (custom[wd]?.length && contentAt(custom, wd, shift).includes(x.lift)) continue
      const hit = [...out.keys()].find((k) => k > x.date && k <= plusDays(x.date, 6) && out.get(k)?.includes(x.lift as LiftKey))
      if (!hit) continue
      const rest = (out.get(hit) as LiftKey[]).filter((k) => k !== x.lift)
      if (rest.length) out.set(hit, rest)
      else out.delete(hit)
    }
  }
  return out
}

/** 템플릿 순서에서 오늘 날에 없는 종목을 하면, 그 종목이 있는 다음 날을 오늘로 (몇 칸 넘길지, 없으면 0) */
export function shiftFor(prog: ProgramId, i: number, lift: LiftKey): number {
  const days = WEEK[prog]
  if (days[i].lifts.includes(lift)) return 0
  for (let n = 1; n < days.length; n++) if (days[(i + n) % days.length].lifts.includes(lift)) return n
  return 0
}

/** 내 주간 표: 요일(0 일 ~ 6 토)마다 그 요일에 하는 종목. 빈 칸은 쉬는 날 */
export type WeekPlan = LiftKey[][]

const plusDays = (date: string, n: number) => {
  const [y, m, dd] = date.split('-').map(Number)
  return ymd(new Date(y, m - 1, dd + n))
}

/** 템플릿대로 앞으로 한 주를 요일 표로 (내 주간 표를 처음 짤 때 시작점) */
export function weekOf(sessions: { date: string; program?: string; free?: boolean }[], prog: ProgramId, shift: number, today: string, trainDays = TRAIN_DAYS[prog]): WeekPlan {
  const out: WeekPlan = [[], [], [], [], [], [], []]
  const seen = new Set<number>()
  for (const [date, lifts] of planDates(sessions, prog, shift, today, plusDays(today, 7), trainDays)) {
    const wd = new Date(date + 'T12:00:00').getDay()
    if (!seen.has(wd)) out[wd] = lifts
    seen.add(wd)
  }
  return out
}

const WEEKDAY = () => [L('일요일', 'Sunday'), L('월요일', 'Monday'), L('화요일', 'Tuesday'), L('수요일', 'Wednesday'), L('목요일', 'Thursday'), L('금요일', 'Friday'), L('토요일', 'Saturday')]

/** 내 주간 표로 오늘 할 것: 오늘 요일에 종목이 있으면 오늘, 없으면 다음 훈련 요일 */
/**
 * 훈련 요일 wd에 할 것. shift만큼 표의 다음 훈련 요일 것을 당겨 온다 ('다음 날로'),
 * 넘긴 채 훈련하면 그대로 이어져 요일마다 한 칸씩 밀린 순서로 돈다.
 */
export function contentAt(plan: WeekPlan, wd: number, shift: number): LiftKey[] {
  const days = [0, 1, 2, 3, 4, 5, 6].filter((i) => plan[i]?.length)
  const p = days.indexOf(wd)
  return p < 0 ? [] : plan[days[(((p + shift) % days.length) + days.length) % days.length]]
}

export function customSlot(plan: WeekPlan, today: string, started: boolean, shift = 0): { i: number; slot: DaySlot; started: boolean } {
  const wd = new Date(today + 'T12:00:00').getDay()
  const days = [0, 1, 2, 3, 4, 5, 6].filter((i) => plan[i]?.length)
  for (let n = 0; n < 7; n++) {
    const i = (wd + n) % 7
    if (!plan[i]?.length) continue
    // 이름은 지금 할 내용이 원래 있던 요일 (넘겼으면 '수요일 것'을 월요일에)
    const from = days[(((days.indexOf(i) + shift) % days.length) + days.length) % days.length]
    return { i, slot: { name: () => (from === i ? WEEKDAY()[i] : L(`${WEEKDAY()[from]} 것`, `${WEEKDAY()[from]}'s`)), lifts: contentAt(plan, i, shift) }, started: started && n === 0 }
  }
  return { i: wd, slot: { name: () => L('쉬는 주', 'Rest week'), lifts: [] }, started: false }
}

/** 처방 상태를 그 날 종류에 맞춘다. Texas는 줄(stage), RTS는 블록 안 날(count, 앞으로만 넘겨 블록이 끝나지 않게 되돌리지 않음) */
function toKind(prog: ProgramId, p: LiftProgress, kind: number): LiftProgress {
  if (prog === 'texas') return p.stage === kind ? p : { ...p, stage: kind as Stage }
  if (prog === 'rts' && p.stage < 4) {
    let c = p.count ?? 0
    while (c % 3 !== kind) c++
    return c === (p.count ?? 0) ? p : { ...p, count: c }
  }
  return p
}

/**
 * 날마다 처방이 다른 프로그램(Texas·RTS): 종목마다 다음에 할 날을 찾아 처방을 그 날에 맞춘다.
 * 오늘 이미 한 종목은 오늘 다음 날부터 찾는다.
 */
export function alignLifts<T extends LiftProgress>(
  lifts: Record<LiftKey, T>,
  sessions: { date: string; program?: string; free?: boolean; lift: LiftKey }[],
  prog: ProgramId,
  shift: number,
  today: string,
  step: number,
): Record<LiftKey, T> {
  const days = WEEK[prog]
  if (!days.some((x) => x.kind)) return lifts
  const { i, started } = todaySlot(sessions, prog, shift, today)
  let out = lifts
  for (const k of Object.keys(lifts) as LiftKey[]) {
    const done = started && sessions.some((x) => x.lift === k && x.date === today && x.program === prog && !x.free)
    for (let n = done ? 1 : 0; n <= days.length; n++) {
      const kind = days[(i + n) % days.length].kind?.[k]
      if (kind === undefined) continue
      const q = toKind(prog, lifts[k], kind)
      if (q !== lifts[k]) out = { ...out, [k]: withMain(programOf(prog), k, q, step) as T }
      break
    }
  }
  return out
}
