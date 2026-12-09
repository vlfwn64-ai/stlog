import type { LiftKey, Rpe, Unit } from './logic/program'
import { deloadSets, pctAt, roundDown, stepOf, testResult, warmups } from './logic/program'
import type { AfterResult, ProgramId } from './logic/programs'
import { accNext, accessoriesOf } from './logic/accessory'
import { shiftFor } from './logic/week'
import { NOGEAR, atTest, programOf, volumeSets, weekFreqOf, recalcE1rm, roughE1rm, sessionE1rm, toPlate, withMain } from './logic/programs'
import type { AppState, Body, EtcItem, LiftState, RestState, SessionLog, SetRow } from './store'
import type { Exercise } from './exercises'
import { aligned, daySlotOf, getState, initLift, progOf, setState, step, today, uid } from './store'

const row = (type: SetRow['type'], weight: number, reps: number, extra?: Partial<SetRow>): SetRow => ({
  id: uid(),
  type,
  weight,
  reps,
  done: false,
  gear: [],
  ...extra,
})

/** 이번 주 월요일 (YYYY-MM-DD) */
function weekStart() {
  const d = new Date()
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 주 1회 종목인데 이번 주에 이미 프로그램 세션을 했으면 true → 오늘은 볼륨 세트 */
export function volumeWeek(s: AppState, lift: LiftKey): boolean {
  const prog = progOf(s)
  if (!s.settings.volWeek || weekFreqOf(prog.id, lift) !== 1) return false
  const ws = weekStart()
  return s.sessions.some((x) => x.lift === lift && !x.deload && !x.free && programOf(x.program).id === prog.id && x.date >= ws)
}

/** 오늘 훈련 시작 (정규 세션 또는 디로드). 주 1회 종목을 그 주에 또 하면 볼륨 세트 */
export function startWorkout(lift: LiftKey, deload = false, ng = false) {
  const s = getState()
  const p = s.lifts[lift]
  const prog = progOf(s)
  const st = step(s)
  const { bar, unit } = s.settings
  let sets: SetRow[]
  const vol = !deload && volumeWeek(s, lift)
  const sc = <T extends { weight: number }>(w: T): T => (ng ? { ...w, weight: roundDown(w.weight * NOGEAR, st) } : w)
  if (vol) {
    const work = volumeSets(prog, lift, p, st).map(sc)
    sets = [
      ...warmups(work[0].weight, { lift, step: st, bar, unit, heavy: false }).map((w) => row('W', w.weight, w.reps)),
      ...work.map((w) => row('B', w.weight, w.reps, { goal: w.reps, noRpe: true })),
    ]
  } else if (deload) {
    const work = deloadSets(lift, p.oneRM, st)
    sets = [
      ...warmups(work[0].weight, { lift, step: st, bar, unit, heavy: false }).map((w) => row('W', w.weight, w.reps)),
      ...work.map((w) => row('B', w.weight, w.reps)),
    ]
  } else {
    const work = prog.sets(lift, p, st).map(sc)
    // 본세트가 피라미드로 올라가는 프로그램은 첫 본세트까지만 웜업
    const top = prog.warmFirst ? work[0].weight : Math.max(...work.map((w) => w.weight))
    sets = [
      ...warmups(top, { lift, step: st, bar, unit, heavy: prog.heavy(p) || !!prog.topSet }).map((w) => row('W', w.weight, w.reps)),
      ...work.map((w) => row(w.type, w.weight, w.reps, { goal: w.reps, ...(w.rpe ? {} : { noRpe: true }), ...(prog.id === 'rts' && w.type === 'B' && w.at ? { target: w.at } : {}) })),
    ]
  }
  setState((x) => ({ ...x, active: { start: Date.now(), lift, program: prog.id, date: today(), stage: p.stage, deload, sets, ...(vol ? { free: true, vol: true } : {}), ...(ng ? { ng: true } : {}) } }))
}

/** 프로그램 밖 자유 기록 시작 (OHP가 없는 프로그램의 OHP): 지난번 세트를 그대로, 없으면 1RM 70%로 3×5 */
export function startFreeWorkout(lift: LiftKey) {
  const s = getState()
  const p = s.lifts[lift]
  const st = step(s)
  const { bar, unit } = s.settings
  const last = [...s.sessions].reverse().find((x) => x.lift === lift && !x.deload && x.sets.some((r) => r.type !== 'W' && r.done))
  const work = last
    ? last.sets.filter((r) => r.type !== 'W' && r.done).map((r) => row(r.type, r.weight, r.reps))
    : [0, 1, 2].map(() => row('N', Math.max(st, roundDown(p.oneRM * 0.7, st)), 5))
  const top = Math.max(...work.map((w) => w.weight))
  const sets = [...warmups(top, { lift, step: st, bar, unit, heavy: false }).map((w) => row('W', w.weight, w.reps)), ...work]
  setState((x) => ({ ...x, active: { start: Date.now(), lift, date: today(), stage: p.stage, deload: false, free: true, sets } }))
}

export function updateSets(fn: (sets: SetRow[]) => SetRow[]) {
  setState((x) => (x.active ? { ...x, active: { ...x.active, sets: fn(x.active.sets) } } : x))
}

export function cancelWorkout() {
  setState((x) => ({ ...x, active: undefined }))
}

/** 탑세트 RPE 10이면 그날 백오프 −S (아직 안 한 세트만, 한 번만) */
export function applyTopRpe(rowId: string, rpe: Rpe, got?: number) {
  const st = step(getState())
  updateSets((sets) => {
    const prev = sets.find((r) => r.id === rowId)
    const wasTen = prev?.rpe === 10
    let out = sets.map((r) => (r.id === rowId ? { ...r, rpe, got: rpe === 'fail' ? got : undefined, done: true } : r))
    // RTS 피로 백오프: 마지막 백오프가 목표 RPE보다 쉬웠으면 같은 무게로 한 세트 더
    if (prev?.type === 'B' && prev.target && typeof rpe === 'number' && rpe < prev.target && !prev.done && sets[sets.length - 1].id === rowId) {
      out = [...out, { ...prev, id: uid(), done: false, rpe: undefined, got: undefined }]
    }
    if (prev?.type === 'T' && rpe === 10 && !wasTen) {
      out = out.map((r) => (r.type === 'B' && !r.done ? { ...r, weight: Math.max(st, +(r.weight - st).toFixed(2)) } : r))
    }
    return out
  })
}

/** 프로그램 결과를 종목 상태에 반영 (새 사이클이면 사이클 번호·시작일도) */
function applyResult(prog: ReturnType<typeof programOf>, lift: LiftKey, p: LiftState, r: AfterResult, st: number): LiftState {
  const next = withMain(prog, lift, r.next, st)
  return r.newCycle ? { ...p, ...next, cycleStart: today(), cycle: (p.cycle ?? 1) + 1 } : { ...p, ...next }
}

/** 기록 완료 → 세션 저장, 다음 처방 계산. 저장된 세션 id 반환 */
export function finishWorkout(): string | null {
  const s = getState()
  const a = s.active
  if (!a) return null
  const st = step(s)
  const p = s.lifts[a.lift]
  const prog = programOf(a.program)
  const est = sessionE1rm(a.sets)
  const vr = !a.deload && !a.free ? prog.variant?.(a.lift, p) : null
  const log: SessionLog = { id: uid(), date: a.date, lift: a.lift, stage: a.stage, deload: a.deload, sets: a.sets, e1rm: vr || a.ng ? null : a.free ? (est ?? roughE1rm(a.sets)) : est, ...(vr ? { variant: vr.id } : {}), cycle: p.cycle ?? 1, program: prog.id, ...(a.free ? { free: true } : {}), ...(a.vol ? { vol: true } : {}), ...(a.ng ? { ng: true } : {}), ...(a.start ? { start: a.start, end: Date.now() } : {}) }
  let lifts = s.lifts
  // 자유 기록은 처방을 안 바꾼다
  if (!a.deload && !a.free && !a.ng) {
    const r = prog.after(a.lift, p, a.sets, st, s.settings.hypSessions)
    const np = applyResult(prog, a.lift, p, r, st)
    if (r.advanced || r.change !== 0 || r.next !== p) {
      log.next = { top: np.top, backoff: np.backoff, topChange: r.change, boChange: r.boChange, advanced: r.advanced, stage: np.stage, newCycle: r.newCycle }
    }
    lifts = { ...lifts, [a.lift]: np }
  }
  // 오늘 날에 없는 종목을 했으면 그 종목이 있는 다음 날을 오늘로 (템플릿 순서일 때. 내 주간 표는 계획에서 빼는 걸로 반영)
  const slot = daySlotOf(s)
  const n = !s.settings.weekPlan && !a.free && !a.deload ? shiftFor(prog.id, slot.i, a.lift) : 0
  // 넘긴 날에서 훈련하면 그 날이 기준이 된다 (더는 이전 날로 못 감)
  setState((x) => aligned({ ...x, lifts, sessions: [...x.sessions, log], active: undefined, daySkip: 0, dayShift: (x.dayShift ?? 0) + n }))
  return log.id
}

/** 요일 템플릿: 오늘 할 날을 다음 날로 넘긴다 */
export function skipDay() {
  setState((x) => aligned({ ...x, ...(x.settings.weekPlan ? { weekShift: (x.weekShift ?? 0) + 1 } : { dayShift: (x.dayShift ?? 0) + 1 }), daySkip: (x.daySkip ?? 0) + 1 }))
}

/** '다음 날로'를 되돌린다 (훈련하기 전까지만) */
export function prevDay() {
  setState((x) => (x.daySkip ? aligned({ ...x, ...(x.settings.weekPlan ? { weekShift: (x.weekShift ?? 0) - 1 } : { dayShift: (x.dayShift ?? 0) - 1 }), daySkip: x.daySkip - 1 }) : x))
}

/** 다음 단계(주)로 */
export function goNextStage(lift: LiftKey) {
  const s = getState()
  const p = s.lifts[lift]
  const prog = progOf(s)
  const st = step(s)
  const np = applyResult(prog, lift, p, prog.advance(lift, p, st), st)
  setState((x) => ({ ...x, lifts: { ...x.lifts, [lift]: np } }))
}

/** 다음 단계로 넘기면 어떻게 되는지 (확인 팝업용) */
export function previewNextStage(s: AppState, lift: LiftKey) {
  const p = s.lifts[lift]
  const prog = progOf(s)
  const st = step(s)
  const r = prog.advance(lift, p, st)
  return { next: withMain(prog, lift, r.next, st), newCycle: r.newCycle }
}

/** 테스트 저장. mode: new = 새 사이클(처음부터), keep = 1RM만 갱신 */
export function finishTest(lift: LiftKey, attempts: { weight: number; ok: boolean }[], mode: 'new' | 'keep'): string {
  const s = getState()
  const p = s.lifts[lift]
  const newRM = testResult(p.oneRM, attempts)
  const id = uid()
  const lp: LiftState =
    mode === 'new' ? { ...initLift(s.settings.program, lift, newRM, step(s)), cycleStart: today(), cycle: (p.cycle ?? 1) + 1 } : { ...p, oneRM: newRM }
  setState((x) => ({
    ...x,
    // OHP 테스트를 했으면 OHP 1RM은 정한 것
    settings: lift === 'O' ? { ...x.settings, ohpRmSet: true } : x.settings,
    lifts: { ...x.lifts, [lift]: lp },
    tests: [
      ...x.tests,
      {
        id,
        date: today(),
        lift,
        attempts,
        prevRM: p.oneRM,
        newRM,
        endedCycle: mode === 'new' ? p.cycleStart : undefined,
        cycleNo: mode === 'new' ? (p.cycle ?? 1) : undefined,
        program: s.settings.program ?? 'stlog',
        at: Date.now(),
      },
    ],
    rmHistory: [...x.rmHistory, { date: today(), lift, rm: newRM }],
  }))
  return id
}

/** GZCLP 원래 재시작: 10×1 다음엔 1RM이 아니라 5RM을 다시 재서 그 85%로 새 사이클 (5RM → 1RM은 RPE 표) */
export function restartGz(lift: LiftKey, rm5: number) {
  const s = getState()
  const p = s.lifts[lift]
  const rm = Math.round((rm5 / pctAt(5)) * 2) / 2
  setState((x) => ({
    ...x,
    lifts: { ...x.lifts, [lift]: { ...initLift(x.settings.program, lift, rm, step(x)), cycleStart: today(), cycle: (p.cycle ?? 1) + 1 } },
    rmHistory: [...x.rmHistory, { date: today(), lift, rm }],
  }))
}

/** OHP 1RM 정하기 (처음 OHP 화면·설정의 다이얼) */
export function setOhpRM(rm: number) {
  if (rm !== getState().lifts.O.oneRM) setOneRM('O', rm)
  setState((x) => ({ ...x, settings: { ...x.settings, ohpRmSet: true } }))
}

/** OHP 1RM 묻기를 건너뜀 (처음 값 그대로, 설정에서 바꿀 수 있다) */
export function skipOhpRM() {
  setState((x) => ({ ...x, settings: { ...x.settings, ohpRmSet: true } }))
}

/** 설정에서 1RM을 직접 바꾸면 지금 줄 처방도 다시 계산 */
export function setOneRM(lift: LiftKey, rm: number) {
  const s = getState()
  const p = s.lifts[lift]
  const prog = progOf(s)
  const st = step(s)
  const np = withMain(prog, lift, prog.rebase(lift, p, rm, st), st)
  setState((x) => ({
    ...x,
    lifts: { ...x.lifts, [lift]: { ...p, ...np } },
    rmHistory: [...x.rmHistory, { date: today(), lift, rm }],
  }))
}

/** 프로그램 바꾸기: 세 종목 모두 지금 1RM으로 새 사이클 */
/** 프로그램 바꾸기. days: 프로그램 고를 때 정한 훈련 요일 (없으면 그 프로그램 기본) */
export function setProgram(id: ProgramId, days?: number[]) {
  const s = getState()
  const st = step(s)
  const lifts = Object.fromEntries(
    (Object.keys(s.lifts) as LiftKey[]).map((k) => {
      const p = s.lifts[k]
      return [k, { ...initLift(id, k, p.oneRM, st), cycleStart: today(), cycle: (p.cycle ?? 1) + 1 }]
    }),
  ) as typeof s.lifts
  setState((x) => aligned({ ...x, settings: { ...x.settings, program: id, trainDays: days, weekPlan: undefined }, lifts }))
}

/** 성별·키·몸무게 */
export function setBody(body: Body) {
  setState((x) => ({ ...x, settings: { ...x.settings, body } }))
}

/** 오늘 1RM 테스트 날인지 */
export const testDay = (s: AppState, lift: LiftKey) => atTest(progOf(s), s.lifts[lift])

/** kg ↔ lb 바꾸기: 저장된 모든 무게를 환산 */
export function changeUnit(to: Unit) {
  const s = getState()
  if (s.settings.unit === to) return
  const f = to === 'lb' ? 2.2046 : 1 / 2.2046
  const half = (w: number) => Math.round(w * f * 2) / 2
  const five = (w: number) => Math.round((w * f) / 5) * 5
  const minPlate = 2.5
  const st = stepOf(minPlate)
  const conv = <T extends { weight: number }>(r: T): T => ({ ...r, weight: half(r.weight) })
  const lifts = Object.fromEntries(
    (Object.keys(s.lifts) as LiftKey[]).map((k) => {
      const p = s.lifts[k]
      const q = { ...p, oneRM: five(p.oneRM), top: roundDown(p.top * f, st), backoff: roundDown(p.backoff * f, st), ...(p.tm !== undefined ? { tm: roundDown(p.tm * f, st) } : {}), ...(p.base !== undefined ? { base: roundDown(p.base * f, st) } : {}) }
      return [k, withMain(progOf(s), k, q, st)]
    }),
  ) as typeof s.lifts
  setState((x) => ({
    ...x,
    settings: {
      ...x.settings,
      unit: to,
      minPlate,
      bar: to === 'lb' ? 45 : 20,
      goal: { S: five(x.settings.goal.S), B: five(x.settings.goal.B), D: five(x.settings.goal.D) },
      body: x.settings.body ? { ...x.settings.body, weight: Math.round(x.settings.body.weight * f * 2) / 2 } : undefined,
      // 원판 종류는 새 단위의 기본으로
      plates: undefined,
    },
    weightLog: x.weightLog?.map((w) => ({ ...w, w: Math.round(w.w * f * 10) / 10 })),
    lifts,
    sessions: x.sessions.map((ss) => recalcE1rm({
      ...ss,
      sets: ss.sets.map(conv),
      next: ss.next ? { ...ss.next, top: half(ss.next.top), backoff: half(ss.next.backoff), topChange: half(ss.next.topChange), boChange: half(ss.next.boChange) } : undefined,
    })),
    tests: x.tests.map((t) => ({ ...t, attempts: t.attempts.map(conv), prevRM: five(t.prevRM), newRM: five(t.newRM) })),
    rmHistory: x.rmHistory.map((r) => ({ ...r, rm: five(r.rm) })),
    active: x.active ? { ...x.active, sets: x.active.sets.map(conv) } : undefined,
    // 자유 훈련은 무게를 바꾸지 않고 원래 단위를 적어 둔다 (머신마다 kg/lb가 달라서)
    etcLogs: (x.etcLogs ?? []).map((l) => ({ ...l, items: l.items.map((it) => ({ ...it, unit: it.unit ?? x.settings.unit })) })),
    etcActive: x.etcActive ? { ...x.etcActive, list: x.etcActive.list.map((it) => ({ ...it, unit: it.unit ?? x.settings.unit })) } : undefined,
  }))
}

/** 원판 단위를 바꾸면 지금 처방이 어떻게 되는지 */
export function liftsAtPlate(s: AppState, minPlate: number): AppState['lifts'] {
  const st = stepOf(minPlate)
  const prog = progOf(s)
  return Object.fromEntries((Object.keys(s.lifts) as LiftKey[]).map((k) => [k, { ...s.lifts[k], ...toPlate(prog, k, s.lifts[k], st) }])) as AppState['lifts']
}

/** 원판 최소 단위 바꾸기. adjust면 지금 처방도 새 단위로 내림 */
export function setMinPlate(minPlate: number, adjust: boolean) {
  setState((x) => ({ ...x, settings: { ...x.settings, minPlate }, lifts: adjust ? liftsAtPlate(x, minPlate) : x.lifts }))
}

/** 쉬는 시간 상태 저장 (기록 중 화면을 나갔다 와도 이어진다) */
export function setRest(rest: RestState) {
  setState((x) => (x.active ? { ...x, active: { ...x.active, rest } } : x))
}

/** 지난 기록 수정 (기록만 바뀌고 지금 처방은 그대로) */
export function saveSession(id: string, sets: SetRow[]) {
  setState((x) => ({ ...x, sessions: x.sessions.map((ss) => (ss.id === id ? { ...ss, sets, e1rm: sessionE1rm(sets) ?? (ss.free ? roughE1rm(sets) : null) } : ss)) }))
}

/** 지난 날짜에 기록 추가 (지금 처방은 그대로) */
export function addSession(d: { lift: LiftKey; program?: ProgramId; date: string; stage: number; deload: boolean; free?: boolean; sets: SetRow[] }) {
  const sets = d.sets.filter((r) => r.done)
  if (!sets.length) return
  setState((x) => ({
    ...x,
    sessions: [...x.sessions, { id: uid(), date: d.date, lift: d.lift, stage: d.stage as SessionLog['stage'], deload: d.deload, sets, e1rm: sessionE1rm(sets) ?? roughE1rm(sets), cycle: x.lifts[d.lift].cycle ?? 1, program: d.program, ...(d.free ? { free: true } : {}) }].sort((a, b) =>
      a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
    ),
  }))
}

/** 지난 기록 삭제 (지금 처방은 그대로) */
export function deleteSession(id: string) {
  setState((x) => ({ ...x, sessions: x.sessions.filter((ss) => ss.id !== id) }))
}

/** 테스트 기록 수정 (기록만 바뀌고 지금 1RM·처방은 그대로) */
export function saveTest(id: string, attempts: { weight: number; ok: boolean }[]) {
  setState((x) => {
    const t = x.tests.find((tt) => tt.id === id)
    if (!t) return x
    const newRM = testResult(t.prevRM, attempts)
    // 이 테스트로 남긴 실제 1RM 기록도 같이 고친다
    let done = false
    const rmHistory = [...x.rmHistory]
      .reverse()
      .map((r) => {
        if (!done && r.lift === t.lift && r.date === t.date && r.rm === t.newRM) {
          done = true
          return { ...r, rm: newRM }
        }
        return r
      })
      .reverse()
    return { ...x, tests: x.tests.map((tt) => (tt.id === id ? { ...tt, attempts, newRM } : tt)), rmHistory }
  })
}

/** 테스트 기록 삭제 (지금 1RM·처방은 그대로) */
export function deleteTest(id: string) {
  setState((x) => {
    const t = x.tests.find((tt) => tt.id === id)
    if (!t) return x
    let done = false
    const rmHistory = [...x.rmHistory]
      .reverse()
      .filter((r) => {
        if (!done && r.lift === t.lift && r.date === t.date && r.rm === t.newRM) {
          done = true
          return false
        }
        return true
      })
      .reverse()
    return { ...x, tests: x.tests.filter((tt) => tt.id !== id), rmHistory }
  })
}

/* ───────── 자유 훈련 (ETC) ───────── */

/** kg ↔ lb (자유 훈련 표시용, 0.1 단위) */
export const convW = (w: number, from: Unit, to: Unit) => (from === to ? w : Math.round(w * (to === 'lb' ? 2.2046 : 1 / 2.2046) * 10) / 10)

/** 지금 하는 자유 훈련에서 기록이 남을 운동 (끝냈거나 한 세트라도 한 것) */
const usedItem = (it: EtcItem) => it.fin || it.sets.some((r) => r.done)

/** 같은 운동의 가장 최근 기록 (지금 하는 훈련 포함). brand를 주면 그 회사로 한 것만, skip은 지금 연 운동 */
export function lastEtcItem(s: AppState, id: string, brand?: string, skip?: EtcItem): { item: EtcItem; date: string } | null {
  const ok = (it: EtcItem) => it.ex.id === id && it !== skip && (brand === undefined || (it.brand ?? '') === brand)
  const a = s.etcActive
  const cur = a ? [...a.list].reverse().find((it) => ok(it) && usedItem(it)) : undefined
  if (cur && a) return { item: cur, date: a.date }
  const logs = s.etcLogs ?? []
  for (let i = logs.length - 1; i >= 0; i--) {
    const it = [...logs[i].items].reverse().find(ok)
    if (it) return { item: it, date: logs[i].date }
  }
  return null
}

/** 지난 세트를 새로 할 세트로 (완료는 비우고) */
const freshSets = (sets: SetRow[]): SetRow[] => sets.map((r) => ({ ...r, id: uid(), done: false, rpe: undefined, got: undefined, drops: r.drops?.map((d) => ({ ...d })) }))

/** 운동 하나를 새로 고를 때: 세트·머신 회사·조절·메모·단위는 지난번 그대로 */
function prefill(s: AppState, e: Exercise): EtcItem {
  const last = lastEtcItem(s, e.id)
  const ex = { id: e.id, ko: e.ko, en: e.en, mus: e.mus, sec: e.sec }
  if (!last) return { ex, sets: [0, 1, 2].map(() => ({ id: uid(), type: 'N', weight: 0, reps: 10, done: false, gear: [] })) }
  const p = last.item
  return { ex, sets: freshSets(p.sets), brand: p.brand, adj: p.adj?.map((x) => ({ ...x })), memo: p.memo, unit: p.unit }
}

/** 자유 훈련 시작 (3대 훈련에서 이어서 하면 그 시작 시각·세션을 이어받는다) */
export function startEtc(start?: number, after?: string) {
  setState((x) => (x.etcActive ? x : { ...x, etcActive: { date: today(), start: start ?? Date.now(), list: [], after } }))
}

/** 운동 여러 개 고르기 (고른 순서대로 뒤에 붙인다). 첫 운동을 연다 */
export function pickEtcMany(es: Exercise[]) {
  const s = getState()
  if (!s.etcActive || !es.length) return
  const add = es.map((e) => prefill(s, e))
  setState((x) => (x.etcActive ? { ...x, etcActive: { ...x.etcActive, list: [...x.etcActive.list, ...add], open: x.etcActive.list.length } } : x))
}

/** 원래 프로그램의 보조 종목을 자유 훈련 목록 뒤에 처방대로 채운다 (지난 기록으로 무게를 정함) */
// shortcut: 지난 기록이 다른 단위(kg/lb)여도 증량은 설정 단위의 S로 한다. 섞어 쓰는 사람이 많으면 단위 변환 추가
export function pickEtcPlan(lift: LiftKey, prog: ProgramId | undefined, all: Exercise[]) {
  const s = getState()
  if (!s.etcActive) return
  const st = step(s)
  const add = accessoriesOf(prog, lift).flatMap((spec) => {
    const e = all.find((x) => x.id === spec.ex)
    // 이미 목록에 있으면 (다시 눌렀을 때) 또 넣지 않는다
    if (!e || s.etcActive?.list.some((it) => it.ex.id === e.id)) return []
    const last = lastEtcItem(s, e.id)?.item.sets.filter((r) => r.type !== 'W') ?? null
    const n = accNext(spec, last, (l) => s.lifts[l].oneRM, st)
    const sets: SetRow[] = Array.from({ length: n.sets }, () => ({ id: uid(), type: 'N', weight: n.weight, reps: n.reps, goal: n.reps, done: false, gear: [] }))
    return [{ ...prefill(s, e), sets }]
  })
  if (add.length) setState((x) => (x.etcActive ? { ...x, etcActive: { ...x.etcActive, list: [...x.etcActive.list, ...add] } } : x))
}

/** 로비에서 운동 하나 열기 */
export function openEtc(i: number) {
  setState((x) => (x.etcActive ? { ...x, etcActive: { ...x.etcActive, open: i } } : x))
}

const patchOpen = (fn: (it: EtcItem) => EtcItem) =>
  setState((x) => {
    const a = x.etcActive
    if (!a || a.open === undefined || !a.list[a.open]) return x
    return { ...x, etcActive: { ...a, list: a.list.map((it, i) => (i === a.open ? fn(it) : it)) } }
  })

export function updateEtcSets(fn: (sets: SetRow[]) => SetRow[]) {
  patchOpen((it) => ({ ...it, sets: fn(it.sets) }))
}

/** 지금 연 운동의 머신 회사·조절·메모·단위 */
export function patchEtcItem(p: Partial<EtcItem>) {
  patchOpen((it) => ({ ...it, ...p }))
}

export function setEtcRest(rest: RestState) {
  setState((x) => (x.etcActive ? { ...x, etcActive: { ...x.etcActive, rest } } : x))
}

/** 지금 연 운동 기록 완료 → 다음 차례(아직 안 끝낸 첫 운동)를 연다. 없으면 -1 */
export function finishEtcItem(): number {
  const a = getState().etcActive
  if (!a || a.open === undefined) return -1
  const list = a.list.map((it, i) => (i === a.open ? { ...it, fin: true } : it))
  const next = list.findIndex((it) => !it.fin)
  setState((x) => (x.etcActive ? { ...x, etcActive: { ...x.etcActive, list, open: next >= 0 ? next : undefined } } : x))
  return next
}

/** 자유 훈련 통째로 취소 (기록 안 남김) */
export function cancelEtc() {
  setState((x) => ({ ...x, etcActive: undefined }))
}

/** 오늘 자유 훈련에서 운동 하나 빼기 */
export function removeEtcItem(i: number) {
  setState((x) => {
    const a = x.etcActive
    if (!a) return x
    const open = a.open === undefined || a.open === i ? undefined : a.open > i ? a.open - 1 : a.open
    return { ...x, etcActive: { ...a, list: a.list.filter((_, j) => j !== i), open } }
  })
}

/** 로비에서 꾹 눌러 끌기: from 번째를 to 자리로 */
export function moveEtcItem(from: number, to: number) {
  setState((x) => {
    const a = x.etcActive
    if (!a || from === to) return x
    const list = [...a.list]
    const [it] = list.splice(from, 1)
    list.splice(to, 0, it)
    const openIt = a.open !== undefined ? a.list[a.open] : undefined
    return { ...x, etcActive: { ...a, list, open: openIt ? list.indexOf(openIt) : undefined } }
  })
}

/** 자유 훈련 끝: 한 세트라도 한 운동만 기록으로 남긴다 */
export function finishEtc(): string | null {
  const a = getState().etcActive
  if (!a) return null
  const items = a.list
    .map(({ fin: _f, ...it }) => ({ ...it, sets: it.sets.filter((r) => r.done) }))
    .filter((it) => it.sets.length)
  const id = uid()
  setState((x) => ({ ...x, etcActive: undefined, etcLogs: items.length ? [...(x.etcLogs ?? []), { id, date: a.date, start: a.start, end: Date.now(), items, ...(a.after ? { after: a.after } : {}) }].sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0)) : x.etcLogs }))
  return items.length ? id : null
}

/** 3대 세션과 이어서 한 자유 훈련 */
export const linkedEtc = (s: AppState, sessionId: string) => (s.etcLogs ?? []).filter((l) => l.after === sessionId && l.items.length)

/** 묶음 지우기: 3대 세션 + 이어서 한 자유 훈련 */
export function deleteGroup(sessionId: string) {
  setState((x) => ({ ...x, sessions: x.sessions.filter((ss) => ss.id !== sessionId), etcLogs: (x.etcLogs ?? []).filter((l) => l.after !== sessionId) }))
}

/** 묶음 운동 시간 고치기: 시작은 3대 세션, 끝은 마지막 자유 훈련(없으면 세션) */
export function setGroupTime(sessionId: string, start: number, end: number) {
  setState((x) => {
    const etcs = (x.etcLogs ?? []).filter((l) => l.after === sessionId)
    const lastId = etcs.length ? etcs.reduce((p, q) => (q.end > p.end ? q : p)).id : undefined
    return {
      ...x,
      sessions: x.sessions.map((ss) => (ss.id === sessionId ? { ...ss, start, end: lastId ? Math.min(Math.max(ss.end ?? start, start), end) : end } : ss)),
      etcLogs: (x.etcLogs ?? []).map((l) => (l.after !== sessionId ? l : { ...l, start: Math.max(start, Math.min(l.start || start, end)), end: l.id === lastId ? end : Math.min(Math.max(l.end || end, start), end) })),
    }
  })
}

/** 자유 훈련 한 번의 운동 시간 고치기 */
export function setEtcTime(id: string, start: number, end: number) {
  setState((x) => ({ ...x, etcLogs: (x.etcLogs ?? []).map((l) => (l.id === id ? { ...l, start, end } : l)) }))
}

/** 지난 자유 훈련: 운동 하나 고치기 (세트가 없으면 그 운동을 뺀다), i가 길이와 같으면 새로 추가 */
export function saveEtcItem(logId: string, i: number, item: EtcItem) {
  const sets = item.sets.filter((r) => r.done)
  setState((x) => ({
    ...x,
    etcLogs: (x.etcLogs ?? []).map((l) => {
      if (l.id !== logId) return l
      const items = [...l.items]
      if (sets.length) items[i] = { ...item, sets }
      else items.splice(i, 1)
      return { ...l, items }
    }),
  }))
}

/** 지난 날짜에 빈 자유 훈련 기록을 만든다 (시각 0 = 시간 모름) */
export function addEtcLog(date: string, link?: { after: string; start: number; end: number }): string {
  const id = uid()
  setState((x) => ({ ...x, etcLogs: [...(x.etcLogs ?? []), { id, date, start: link?.start ?? 0, end: link?.end ?? 0, items: [], ...(link ? { after: link.after } : {}) }].sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0)) }))
  return id
}

export function deleteEtc(id: string) {
  setState((x) => ({ ...x, etcLogs: (x.etcLogs ?? []).filter((l) => l.id !== id) }))
}

/** 직접 만든 운동 저장 */
export function addCustomExercise(e: Exercise) {
  setState((x) => ({ ...x, customExercises: [...(x.customExercises ?? []), e] }))
}

/** 오늘 체중 적기: 기록에 남기고 내 정보 몸무게도 바꾼다 (DOTS·티어가 바로 다시 계산됨) */
export function logWeight(w: number) {
  setState((x) => {
    const d = today()
    const log = [...(x.weightLog ?? []).filter((e) => e.date !== d), { date: d, w }].sort((p, q) => (p.date < q.date ? -1 : 1))
    const body = x.settings.body ?? { sex: 'm' as const, height: 175, weight: w }
    return { ...x, weightLog: log, settings: { ...x.settings, body: { ...body, weight: w } } }
  })
}

/** 넘긴 걸 모두 되돌려 오늘 계획으로 */
export function backToday() {
  setState((x) => (x.daySkip ? aligned({ ...x, ...(x.settings.weekPlan ? { weekShift: (x.weekShift ?? 0) - x.daySkip } : { dayShift: (x.dayShift ?? 0) - x.daySkip }), daySkip: 0 }) : x))
}

/** 5/3/1 보조 세트 방식 (네 종목 모두) */
export function set531Sup(sup: 'fsl' | 'bbb' | 'none') {
  setState((x) => ({ ...x, lifts: Object.fromEntries(Object.entries(x.lifts).map(([k, v]) => [k, { ...v, sup }])) as typeof x.lifts }))
}
