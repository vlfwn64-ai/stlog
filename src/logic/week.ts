// 요일 템플릿: 프로그램마다 훈련하는 날의 순서 (원래 프로그램의 주간 배치).
// 날짜에 묶지 않고, 이 프로그램으로 훈련한 날 수로 다음 날을 정한다 (주 2~4일 누구나 그대로 돌게).
import { L } from '../i18n'
import type { LiftKey } from './program'
import type { ProgramId } from './programs'

export interface DaySlot {
  name: () => string
  lifts: LiftKey[]
}
const d = (ko: string, en: string, lifts: LiftKey[]): DaySlot => ({ name: () => L(ko, en), lifts })

export const WEEK: Record<ProgramId, DaySlot[]> = {
  // 파워클린은 OHP 뒤, 로우는 벤치 뒤 '이어서 자유 훈련하기'에 자동으로 (accessory.ts)
  ss: [d('A날', 'Day A', ['S', 'B', 'D']), d('B날', 'Day B', ['S', 'O'])],
  linear: [d('A날', 'Day A', ['S', 'B']), d('B날', 'Day B', ['S', 'O', 'D'])],
  gzclp: [d('A1날', 'Day A1', ['S']), d('B1날', 'Day B1', ['O']), d('A2날', 'Day A2', ['B']), d('B2날', 'Day B2', ['D'])],
  // 벤치·OHP는 주마다 번갈아 → 2주가 한 바퀴
  texas: [
    d('볼륨일', 'Volume day', ['S', 'B', 'D']),
    d('회복일', 'Recovery day', ['S', 'O']),
    d('강도일', 'Intensity day', ['S', 'B']),
    d('볼륨일', 'Volume day', ['S', 'O', 'D']),
    d('회복일', 'Recovery day', ['S', 'B']),
    d('강도일', 'Intensity day', ['S', 'O']),
  ],
  '531': [d('OHP날', 'Press day', ['O']), d('데드날', 'Deadlift day', ['D']), d('벤치날', 'Bench day', ['B']), d('스쿼트날', 'Squat day', ['S'])],
  candito: [d('스쿼트날', 'Squat day', ['S']), d('벤치날', 'Bench day', ['B']), d('데드날', 'Deadlift day', ['D'])],
  stlog: [d('스쿼트날', 'Squat day', ['S']), d('벤치날', 'Bench day', ['B']), d('데드날', 'Deadlift day', ['D'])],
  sheiko: [d('1일', 'Day 1', ['S', 'B']), d('2일', 'Day 2', ['B', 'D']), d('3일', 'Day 3', ['S'])],
  conjugate: [d('ME 하체', 'ME lower', ['S', 'D']), d('ME 상체', 'ME upper', ['B']), d('DE 하체', 'DE lower', ['S', 'D']), d('DE 상체', 'DE upper', ['B'])],
  rts: [d('볼륨일', 'Volume day', ['S', 'B', 'D']), d('파워일', 'Power day', ['S', 'B']), d('근력일', 'Strength day', ['S', 'B', 'D'])],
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
