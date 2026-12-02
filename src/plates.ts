// 원판 계산: 무게 → 바 한쪽에 끼울 원판 (헬스장에 있는 원판만, 개수는 넉넉하다고 본다)
import type { Unit } from './logic/program'

/** 고를 수 있는 원판 (무거운 순) */
export const PLATE_SIZES: Record<Unit, number[]> = { kg: [25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5], lb: [55, 45, 35, 25, 10, 5, 2.5, 1] }

/** 기본 원판 (25kg·55lb는 없는 헬스장이 많아서 뺀다). 최소 원판보다 가벼운 건 없음 */
export const defaultPlates = (unit: Unit, minPlate: number) => (unit === 'kg' ? [20, 15, 10, 5, 2.5, 1.25, 1, 0.5] : [45, 35, 25, 10, 5, 2.5, 1]).filter((p) => p >= minPlate)

/** 설정의 원판 (없으면 기본). 최소 원판은 늘 들어 있다 */
export function platesOf(s: { unit: Unit; minPlate: number; plates?: number[] }) {
  const list = (s.plates?.length ? s.plates : defaultPlates(s.unit, s.minPlate)).filter((p) => p >= s.minPlate)
  return [...new Set([...list, s.minPlate])].sort((a, b) => b - a)
}

/** 한쪽 원판 (무거운 것부터). rest > 0이면 그만큼은 못 맞춘 것 */
export function loadOf(weight: number, bar: number, plates: number[]): { side: number[]; rest: number } {
  let left = Math.round(((weight - bar) / 2) * 1000) / 1000
  const side: number[] = []
  if (left <= 0) return { side, rest: 0 }
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (left >= p - 1e-9) {
      side.push(p)
      left = Math.round((left - p) * 1000) / 1000
    }
  }
  return { side, rest: left }
}

/** 원판 색 (IPF 대회 색) */
export function plateColor(p: number, unit: Unit): { bg: string; fg: string; h: number } {
  const kg = unit === 'kg' ? p : p / 2.2046
  if (kg >= 24) return { bg: '#D92B3A', fg: '#fff', h: 50 }
  if (kg >= 19) return { bg: '#2272EB', fg: '#fff', h: 46 }
  if (kg >= 14) return { bg: '#E8B400', fg: '#191F28', h: 42 }
  if (kg >= 9) return { bg: '#0B8048', fg: '#fff', h: 38 }
  if (kg >= 4) return { bg: '#F2F4F6', fg: '#191F28', h: 32 }
  if (kg >= 2) return { bg: '#191F28', fg: '#fff', h: 28 }
  return { bg: '#B0B8C1', fg: '#191F28', h: 24 }
}
