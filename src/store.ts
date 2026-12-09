import { useSyncExternalStore } from 'react'
import type { Big3, LiftKey, LiftProgress, Rpe, SetType, Unit } from './logic/program'
import { roundDown, stepOf } from './logic/program'
import type { ProgramId, Sex } from './logic/programs'
import { normProgram, programOf, recalcE1rm, withMain } from './logic/programs'
import { TRAIN_DAYS, alignLifts, customSlot, planDates, todaySlot } from './logic/week'
import type { Exercise, ExerciseRef } from './exercises'
import { PREVIEW } from './config'

export interface Settings {
  unit: Unit
  minPlate: number
  bar: number
  gear: string[]
  /** 직접 추가한 장비 이름 */
  customGear: string[]
  /** 목록에서 지운 기본 장비 */
  removedGear?: string[]
  /** 목표 1RM (3대만) */
  goal: Record<Big3, number>
  /** 화면 테마 */
  theme: 'light' | 'dark' | 'system'
  /** 사용자가 테마를 직접 골랐는지 (안 골랐으면 시스템을 따른다) */
  themeChosen?: boolean
  /** 베타: 주 1회 종목을 그 주에 또 하면 볼륨 세트로 (기본 끔) */
  volWeek?: boolean
  /** 실험실: 훈련 시작 창의 노기어 토글 (기본 끔) */
  labNoGear?: boolean
  /** 실험실: 친구 탭 숨김 (기본은 보임) */
  friendsOff?: boolean
  /** 쉬는 시간 끝 알림음 (기본 켬) */
  sound?: boolean
  /** 관리자가 준 미라클 티어 보이기 (끄면 원래 3대 티어) */
  miracle?: boolean
  /** 언어 (없으면 기기 언어) */
  lang?: 'ko' | 'en'
  /** ST LOG 기본 근비대 블록 세션 수 (없으면 4) */
  hypSessions?: number
  /** 훈련 프로그램 (없으면 ST LOG 기본). 예전 id는 normProgram으로 바꿔 읽는다 */
  program?: ProgramId
  /** 훈련 요일 (0 일 ~ 6 토). 없으면 프로그램 기본 (TRAIN_DAYS) */
  trainDays?: number[]
  /** 내 주간 표 (요일마다 종목, 직접 짠 것). 있으면 프로그램 템플릿 대신 이걸로 */
  weekPlan?: LiftKey[][]
  /** 성별·키(cm)·몸무게(설정 단위) */
  body?: Body
  /** OHP 1RM을 직접 정했는지 (안 정했으면 OHP 화면에 처음 들어갈 때 묻는다) */
  ohpRmSet?: boolean
  /** 알림을 마지막으로 본 시각 (그 뒤 글은 안 읽은 글, ISO) */
  noticeSeen?: string
  /** 헬스장에 있는 원판 (원판 계산기). 없으면 기본 */
  plates?: number[]
}

export interface Body {
  sex: Sex
  height: number
  weight: number
}

export interface SetRow {
  id: string
  type: SetType
  weight: number
  reps: number
  done: boolean
  rpe?: Rpe
  gear: string[]
  /** 완료할 때 RPE를 묻지 않는 세트 */
  noRpe?: boolean
  /** 피로 백오프 목표 RPE: 이보다 쉬웠으면 세트를 하나 더 (RTS) */
  target?: number
  /** 처방 횟수 (기록한 횟수와 비교해 성공·실패 판정) */
  goal?: number
  /** 실패한 세트에서 실제로 든 개수, 보조세트에서 혼자 든 개수 */
  got?: number
  /** 드롭세트: 이어서 내린 무게·횟수 */
  drops?: { weight: number; reps: number }[]
}

export interface ActiveWorkout {
  /** 훈련 시작 시각 (ms). 오른쪽 위 운동 시간 */
  start?: number
  /** 프로그램 밖 자유 기록 (OHP가 없는 프로그램의 OHP). 다음 처방을 바꾸지 않는다 */
  free?: boolean
  /** 볼륨 세트 (주 1회 종목을 그 주에 또 할 때). free와 같이 쓰여 처방을 안 바꾼다 */
  vol?: boolean
  /** 노기어 세션 */
  ng?: boolean
  lift: LiftKey
  program?: ProgramId
  date: string
  stage: number
  deload: boolean
  sets: SetRow[]
  /** 쉬는 시간: endAt이 있으면 도는 중(끝나는 시각 ms), 없으면 멈춤(left초) */
  rest?: RestState
}

export interface RestState {
  base: number
  endAt: number | null
  left: number
}

export interface SessionLog {
  id: string
  date: string
  lift: LiftKey
  stage: number
  deload: boolean
  sets: SetRow[]
  e1rm: number | null
  cycle?: number
  /** 이 세션을 한 프로그램 */
  program?: ProgramId
  /** 자유 운동 (프로그램 밖에서 지난 날짜에 추가한 기록) */
  free?: boolean
  /** 볼륨 세트 (free와 같이) */
  vol?: boolean
  /** 본 종목 대신 한 변형 종목 id (Conjugate ME) */
  variant?: string
  /** 노기어로 한 세션: 처방 무게의 95%, 추정 1RM·PR·다음 처방에 안 넣는다 */
  ng?: boolean
  /** 훈련 시작·끝 시각 (ms) */
  start?: number
  end?: number
  next?: { top: number; backoff: number; topChange: number; boChange: number; advanced: boolean; stage: number; newCycle?: boolean }
}

/** 머신 높낮이·위치 조절 한 칸 (예: 가슴 패드 높이 3) */
export interface EtcAdj {
  name: string
  value: string
}

/** 자유 훈련(ETC)의 운동 하나 */
export interface EtcItem {
  ex: ExerciseRef & { mus: string[]; sec: string[] }
  sets: SetRow[]
  /** 머신 회사 (파나타·사이벡스 등). 같은 회사로 한 지난 무게를 불러온다 */
  brand?: string
  /** 높낮이·위치 조절 */
  adj?: EtcAdj[]
  /** 자유 메모 */
  memo?: string
  /** 이 운동 무게 단위 (없으면 설정 단위). 머신마다 kg/lb가 달라서 운동마다 기억 */
  unit?: Unit
  /** 지금 하는 자유 훈련에서 '기록 완료'를 눌렀는지 */
  fin?: boolean
}

/** 자유 훈련 한 번 (여러 운동) */
export interface EtcLog {
  id: string
  date: string
  /** 시작·끝 시각 (ms) → 운동 시간 */
  start: number
  end: number
  items: EtcItem[]
  /** 3대 훈련에서 '이어서 자유 훈련하기'로 했으면 그 세션 id (기록 탭에서 한 묶음) */
  after?: string
}

/** 지금 하는 자유 훈련 */
export interface EtcActive {
  date: string
  start: number
  /** 고른 운동 (고른 순서, 로비에서 꾹 눌러 바꿈). 끝낸 운동은 fin */
  list: EtcItem[]
  /** 지금 기록 화면에 연 운동 (list 번호) */
  open?: number
  rest?: RestState
  /** 3대 훈련에서 이어서 한 자유 훈련이면 그 세션 id */
  after?: string
  /** 예전 저장 형식 (끝낸 운동 · 기록 중인 운동) → list로 바꿔 읽는다 */
  items?: EtcItem[]
  cur?: EtcItem
}

export interface TestLog {
  id: string
  date: string
  lift: LiftKey
  attempts: { weight: number; ok: boolean }[]
  prevRM: number
  newRM: number
  /** 이 테스트로 끝난 사이클의 시작일 (새 사이클을 시작한 경우) */
  endedCycle?: string
  /** 끝난 사이클 번호 */
  cycleNo?: number
  /** 테스트할 때 프로그램 */
  program?: ProgramId
  /** 테스트한 시각 (ms). 같은 날 기록 순서용 */
  at?: number
}

export interface LiftState extends LiftProgress {
  cycleStart: string
  /** 사이클 번호 (1부터) */
  cycle?: number
}

export interface AppState {
  version: 1
  onboarded: boolean
  settings: Settings
  lifts: Record<LiftKey, LiftState>
  sessions: SessionLog[]
  tests: TestLog[]
  /** 실제 1RM 기록 (온보딩·테스트) */
  rmHistory: { date: string; lift: LiftKey; rm: number }[]
  active?: ActiveWorkout
  /** 자유 훈련 기록 */
  etcLogs?: EtcLog[]
  /** 지금 하는 자유 훈련 */
  etcActive?: EtcActive
  /** 요일 템플릿에서 '다음 날로'를 누른 수 (오늘 할 날 = 훈련한 날 수 + 이것) */
  dayShift?: number
  /** 마지막 훈련 뒤로 '다음 날로'를 누른 수 ('이전 날로'로 되돌릴 수 있는 만큼). 훈련하면 0 */
  daySkip?: number
  /** 내 주간 표에서 '다음 날로'로 당긴 칸 수 (넘긴 채 훈련하면 그대로 이어짐) */
  weekShift?: number
  /** 직접 추가한 운동 */
  customExercises?: Exercise[]
  /** 체중 기록 (설정 단위). 마지막 값이 내 정보 몸무게 */
  weightLog?: { date: string; w: number }[]
  /** 마지막으로 바뀐 시각 (동기화 비교용, ms) */
  updatedAt?: number
}

// 미리보기는 따로 저장해서 원래 앱 기록을 건드리지 않는다
const KEY = PREVIEW ? 'stlog:preview' : 'stlog:v1'

export const GEAR = ['벨트', '스트랩', '니슬리브', '니랩', '리스트랩', '엘보슬리브', '역도화']

/** 고를 수 있는 장비 전체 (기본 + 직접 추가) */
export const allGear = (s: Settings) => [...GEAR.filter((g) => !(s.removedGear ?? []).includes(g)), ...s.customGear.filter((g) => !GEAR.includes(g))]

export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const uid = () => Math.random().toString(36).slice(2, 10)

/** 프로그램 첫 처방 (대표 무게까지 맞춘 것) */
export function initLift(program: ProgramId | undefined, lift: LiftKey, oneRM: number, step: number): LiftProgress {
  const prog = programOf(program)
  return withMain(prog, lift, prog.init(lift, oneRM, step), step)
}

/** OHP 1RM을 모를 때 처음 값: 벤치 1RM의 60% (설정에서 바꿀 수 있다) */
export const ohpGuess = (benchRM: number, minPlate: number) => Math.max(stepOf(minPlate), roundDown(benchRM * 0.6, stepOf(minPlate)))

export function initialLifts(now: Record<Big3, number> & { O?: number }, minPlate: number, program?: ProgramId): Record<LiftKey, LiftState> {
  const step = stepOf(minPlate)
  const mk = (k: LiftKey, rm: number): LiftState => ({ ...initLift(program, k, rm, step), cycleStart: today(), cycle: 1 })
  return { S: mk('S', now.S), B: mk('B', now.B), D: mk('D', now.D), O: mk('O', now.O ?? ohpGuess(now.B, minPlate)) }
}

/** OHP가 없던 예전 기록이면 OHP 상태를 채운다 (불러올 때·서버에서 받을 때) */
export function withOhp(s: AppState): AppState {
  if (s.lifts.O) return s
  const st = stepOf(s.settings.minPlate)
  const rm = ohpGuess(s.lifts.B.oneRM, s.settings.minPlate)
  return { ...s, lifts: { ...s.lifts, O: { ...initLift(s.settings.program, 'O', rm, st), cycleStart: today(), cycle: 1 } } }
}

/** 예전 자유 훈련 형식(items + cur)을 list로 */
export function normEtcActive(a: EtcActive | undefined): EtcActive | undefined {
  if (!a || a.list) return a
  const done = (a.items ?? []).map((it) => ({ ...it, fin: true }))
  const list = a.cur ? [...done, a.cur] : done
  return { date: a.date, start: a.start, rest: a.rest, list, open: a.cur ? list.length - 1 : undefined }
}

/** 불러온 기록 정리: OHP 상태 채우기 + 세션 추정 1RM을 지금 공식으로 다시 계산 */
export function prepare(s: AppState): AppState {
  const o = withOhp(s)
  return aligned({ ...o, sessions: o.sessions.map(recalcE1rm), etcActive: normEtcActive(o.etcActive) })
}

/** 날마다 처방이 다른 프로그램(Texas·RTS)은 종목 처방을 요일 템플릿의 다음 날에 맞춘다 */
export function aligned(s: AppState): AppState {
  // 내 주간 표면 날 종류가 없으니 종목마다 자기 순서대로
  if (s.settings.weekPlan) return s
  const lifts = alignLifts(s.lifts, s.sessions, programOf(s.settings.program).id, s.dayShift ?? 0, today(), stepOf(s.settings.minPlate))
  return lifts === s.lifts ? s : { ...s, lifts }
}

/** 지금 프로그램이 OHP를 처방하는지 (아니면 OHP는 자유 기록 + 1RM 추이만) */
export const hasOhp = (s: AppState) => programOf(s.settings.program).ohp

/** 종목 화면 위쪽 탭 순서: Bench · Deadlift · Squat · OHP (OHP는 프로그램과 상관없이 늘 탭에) */
export function tabLifts(s?: AppState, cur?: LiftKey | 'E'): LiftKey[] {
  const all: LiftKey[] = ['B', 'D', 'S', 'O']
  // 오늘 계획이 있으면 계획 종목(과 지금 보는·기록 중인 종목)만 탭에 남긴다
  const plan = s ? daySlotOf(s).slot.lifts : []
  return s && plan.length ? all.filter((k) => plan.includes(k) || k === cur || s.active?.lift === k) : all
}

/** 지금 프로그램 */
export const progOf = (s: AppState) => programOf(s.settings.program)
/** 훈련 요일 (직접 정한 것, 없으면 프로그램 기본) */
export const trainDaysOf = (s: AppState) => s.settings.trainDays ?? TRAIN_DAYS[progOf(s).id]
/** 오늘(또는 다음) 할 날: 내 주간 표가 있으면 요일로, 없으면 템플릿 순서로 */
export function daySlotOf(s: AppState) {
  const prog = progOf(s).id
  const t = today()
  const w = s.settings.weekPlan
  if (!w) return todaySlot(s.sessions, prog, s.dayShift ?? 0, t)
  const c = customSlot(w, t, s.sessions.some((x) => x.date === t && x.program === prog && !x.free), s.weekShift ?? 0)
  // 이번 주에 이미 미리 한 종목이라 오늘 계획에서 빠졌으면 오늘은 모든 칸 열림
  if (!c.started) c.slot.lifts = planDates(s.sessions, prog, s.weekShift ?? 0, t, t, trainDaysOf(s), w).get(t) ?? []
  return c
}
/** 앞으로의 계획 (오늘부터 until까지 날짜 → 종목) */
export const planOf = (s: AppState, until: string) => planDates(s.sessions, progOf(s).id, (s.settings.weekPlan ? s.weekShift : s.dayShift) ?? 0, today(), until, trainDaysOf(s), s.settings.weekPlan)

function defaults(): AppState {
  const now = { S: 140, B: 100, D: 180 }
  return {
    version: 1,
    onboarded: false,
    settings: { unit: 'kg', minPlate: 2.5, bar: 20, gear: [], customGear: [], goal: { S: 200, B: 150, D: 250 }, theme: 'system' },
    lifts: initialLifts(now, 2.5),
    sessions: [],
    tests: [],
    rmHistory: [],
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const d = defaults()
      const p = JSON.parse(raw)
      const settings = { ...d.settings, ...p.settings }
      // 테마를 직접 고른 적이 없으면 기본은 시스템 설정
      if (!settings.themeChosen) settings.theme = 'system'
      // 예전 프로그램 id(rpe1·block6)는 지금 id로
      settings.program = normProgram(settings.program)
      return prepare({ ...d, ...p, settings })
    }
  } catch {
    /* 저장소를 못 읽으면 기본값 */
  }
  return defaults()
}

let state: AppState = load()
const listeners = new Set<() => void>()

export function getState() {
  return state
}

type ChangeListener = (fromCloud: boolean) => void
const changeListeners = new Set<ChangeListener>()
/** 기록이 바뀔 때마다 알림 (동기화용). fromCloud면 서버에서 받아온 변경 */
export function onChange(cb: ChangeListener) {
  changeListeners.add(cb)
  return () => changeListeners.delete(cb)
}

export function setState(fn: (s: AppState) => AppState, opts?: { fromCloud?: boolean }) {
  state = fn(state)
  if (!opts?.fromCloud) state = { ...state, updatedAt: Date.now() }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* 저장 실패는 무시 (사파리 개인정보 보호 모드 등) */
  }
  listeners.forEach((l) => l())
  changeListeners.forEach((l) => l(!!opts?.fromCloud))
}

export function resetAll() {
  setState(() => defaults())
}

export function useApp(): AppState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => state,
  )
}

export const step = (s: AppState) => stepOf(s.settings.minPlate)
