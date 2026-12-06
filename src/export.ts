// 운동 기록 CSV 내보내기 (3대 세션 + 자유 훈련, 완료한 세트 한 줄씩)
import { L } from './i18n'
import type { AppState, SetRow } from './store'
import { TH, fmt, typeName } from './theme'

const cell = (v: string | number) => {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(s: AppState): string {
  const unit = s.settings.unit
  const rows: { date: string; at: number; cols: (string | number)[] }[] = []
  const add = (date: string, at: number, name: string, sets: SetRow[], u: string) =>
    sets
      .filter((r) => r.done)
      .forEach((r, i) =>
        rows.push({
          date,
          at,
          cols: [date, name, i + 1, typeName(r.type), fmt(r.weight), u, r.reps, r.rpe ?? '', (r.drops ?? []).map((d) => `${fmt(d.weight)}x${d.reps}`).join(' / ')],
        }),
      )
  for (const x of s.sessions) add(x.date, x.start ?? 0, TH[x.lift].name, x.sets, unit)
  for (const l of s.etcLogs ?? []) for (const it of l.items) add(l.date, l.start, L(it.ex.ko, it.ex.en), it.sets, it.unit ?? unit)
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at)
  const head = [L('날짜', 'Date'), L('운동', 'Exercise'), L('세트', 'Set'), L('종류', 'Type'), L('무게', 'Weight'), L('단위', 'Unit'), L('횟수', 'Reps'), 'RPE', L('드롭', 'Drops')]
  return [head, ...rows.map((r) => r.cols)].map((c) => c.map(cell).join(',')).join('\n')
}

export function downloadCsv(s: AppState) {
  // BOM: 엑셀이 한글을 UTF-8로 읽게
  const blob = new Blob(['﻿' + toCsv(s)], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `stlog-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
