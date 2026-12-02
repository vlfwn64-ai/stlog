import { useEffect, useState } from 'react'
import { loadExercises } from '../exercises'
import type { EtcAdj, EtcItem, SetRow } from '../store'
import { uid, useApp } from '../store'
import type { Unit } from '../logic/program'
import { convW, lastEtcItem } from '../actions'
import { ETC_TH, fmt, md } from '../theme'
import { L } from '../i18n'

/** 세트 볼륨 (웜업 빼고, 한 세트만): 무게 × 횟수 합, 드롭 포함 */
export function etcVolume(sets: SetRow[], from: Unit, to: Unit) {
  let v = 0
  for (const r of sets) {
    if (!r.done || r.type === 'W') continue
    const reps = r.rpe === 'fail' && r.got !== undefined ? r.got : r.reps
    v += convW(r.weight, from, to) * reps
    for (const d of r.drops ?? []) v += convW(d.weight, from, to) * d.reps
  }
  return Math.round(v)
}

/** 이 운동을 한 머신 회사들 (최근 것부터) */
function brandsOf(s: ReturnType<typeof useApp>, exId: string) {
  const out: string[] = []
  const add = (b?: string) => b && !out.includes(b) && out.push(b)
  ;[...(s.etcActive?.list ?? [])].reverse().forEach((it) => it.ex.id === exId && add(it.brand))
  ;[...(s.etcLogs ?? [])].reverse().forEach((l) => [...l.items].reverse().forEach((it) => it.ex.id === exId && add(it.brand)))
  return out
}

/** 프리웨이트·맨몸 (머신 회사를 묻지 않는 장비) */
const FREE_EQ = ['바벨', 'EZ바', '덤벨', '케틀벨', '맨몸', '맨몸운동', '기구 없음', '밴드', '짐볼', '메디신볼']
const isFree = (e?: { eq?: string; ko: string }) => !!e && FREE_EQ.includes(e.eq ?? '') && !e.ko.includes('스미스')

/** 운동 DB(+ 직접 만든 운동)에서 이 운동이 프리웨이트·맨몸인지. 모르는 동안은 null */
function useFree(id: string, custom: { id: string; eq?: string; ko: string }[] | undefined): boolean | null {
  const mine = custom?.find((e) => e.id === id)
  const [free, setFree] = useState<boolean | null>(mine ? isFree(mine) : null)
  useEffect(() => {
    if (mine) return
    let live = true
    loadExercises().then((d) => live && setFree(isFree(d.find((e) => e.id === id))))
    return () => {
      live = false
    }
  }, [id, mine])
  return mine ? isFree(mine) : free
}

/** 자유 훈련 기록 화면 위쪽: 지난 볼륨 그래프 + 메모(머신 회사·조절·메모) */
export function EtcInfo({ item, onPatch, skipLog }: { item: EtcItem; onPatch: (p: Partial<EtcItem>) => void; skipLog?: string }) {
  const s = useApp()
  const su = s.settings.unit
  const [open, setOpen] = useState(false)
  const [brandBuf, setBrandBuf] = useState<string | null>(null)
  /** 회사를 바꿔서 불러온 기록: 되돌리기용 원래 값 */
  const [undo, setUndo] = useState<{ prev: Partial<EtcItem>; date: string; brand: string; sets: SetRow[]; unit: Unit } | null>(null)

  // 프리웨이트·맨몸은 머신 회사를 묻지 않는다 (그래프도 전체)
  const free = useFree(item.ex.id, s.customExercises)
  // 그래프: 메모의 머신 회사를 따라간다 (회사가 없으면 전체)
  const brand = free === false ? item.brand || undefined : undefined
  const pts: { date: string; v: number }[] = []
  for (const l of s.etcLogs ?? []) {
    if (l.id === skipLog) continue
    let v = 0
    let hit = false
    for (const it of l.items) {
      if (it.ex.id !== item.ex.id || (brand && (it.brand ?? '') !== brand)) continue
      hit = true
      v += etcVolume(it.sets, it.unit ?? su, su)
    }
    if (hit && v > 0) pts.push({ date: l.date, v })
  }
  const shown = pts.slice(-8)
  const last = shown[shown.length - 1]

  const W = 320
  const H = 72
  const lo = shown.length ? Math.min(...shown.map((p) => p.v)) * 0.9 : 0
  const hi = shown.length ? Math.max(...shown.map((p) => p.v)) * 1.04 : 1
  const xs = shown.map((_, i) => (shown.length === 1 ? W / 2 : 6 + (i * (W - 12)) / (shown.length - 1)))
  const ys = shown.map((p) => 8 + (H - 14) * (1 - (p.v - lo) / Math.max(1, hi - lo)))
  const path = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(' ')

  const applyBrand = (raw: string) => {
    const b = raw.trim()
    setBrandBuf(null)
    if (b === (item.brand ?? '')) return
    const found = b ? lastEtcItem(s, item.ex.id, b, item) : null
    if (!found) {
      setUndo(null)
      return onPatch({ brand: b || undefined })
    }
    const p = found.item
    const prev: Partial<EtcItem> = { brand: item.brand, adj: item.adj, unit: item.unit, sets: item.sets }
    const fresh = item.sets.some((r) => r.done)
      ? item.sets
      : p.sets.map((r) => ({ ...r, id: uid(), done: false, rpe: undefined, got: undefined, drops: r.drops?.map((d) => ({ ...d })) }))
    onPatch({ brand: b, adj: p.adj?.map((x) => ({ ...x })), unit: p.unit, sets: fresh, memo: p.memo ?? item.memo })
    setUndo({ prev, date: found.date, brand: b, sets: p.sets, unit: p.unit ?? su })
  }

  const adj = item.adj ?? []
  const setAdj = (a: EtcAdj[]) => onPatch({ adj: a })
  const iu = item.unit ?? su
  const summary = [brand, iu !== su ? iu : '', ...adj.filter((x) => x.name || x.value).map((x) => `${x.name} ${x.value}`.trim()), item.memo ?? ''].filter(Boolean).join(' · ')
  const brands = brandsOf(s, item.ex.id)
  const field = { height: 44, borderRadius: 12, background: 'var(--fill)', border: 'none', padding: '0 12px', fontSize: 16, fontWeight: 700, color: 'var(--ink)', outline: 'none', minWidth: 0 } as const
  const label = (t: string) => <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--sub)' }}>{t}</span>

  return (
    <>
      <section aria-label={L('지난 볼륨', 'Past volume')} style={{ borderRadius: 16, background: 'var(--fill2)', padding: '12px 14px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ display: 'flex', flexDirection: 'column' }}>
            {label(L('지난 볼륨 (무게 × 횟수)', 'Past volume (weight × reps)'))}
            {last ? (
              <span className="num" style={{ fontSize: 18, fontWeight: 800 }}>
                {last.v.toLocaleString()}
                {su}
                <span style={{ fontSize: 12, fontWeight: 700, color: ETC_TH.text, marginLeft: 6 }}>{L(`지난번 · ${md(last.date)}`, `Last · ${md(last.date)}`)}</span>
              </span>
            ) : (
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--mute)' }}>{brand ? L(`${brand}로 한 기록이 아직 없어요`, `No ${brand} logs yet`) : L('처음 하는 운동이에요', 'First time')}</span>
            )}
          </span>
          {brand && <span style={{ fontSize: 12, fontWeight: 800, color: ETC_TH.text, background: ETC_TH.tint, borderRadius: 6, padding: '3px 8px', whiteSpace: 'nowrap' }}>{brand}</span>}
        </div>
        {shown.length > 0 && (
          <>
            <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" role="img" aria-label={L('지난 볼륨 그래프', 'Past volume chart')}>
              {[8, H / 2, H - 6].map((y) => (
                <line key={y} x1="0" x2={W} y1={y} y2={y} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              ))}
              {shown.length > 1 && <path d={path} fill="none" stroke={ETC_TH.acc} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
              {xs.map((x, i) => (
                <circle key={i} cx={x} cy={ys[i]} r={i === xs.length - 1 ? 4.5 : 3.5} fill={i === xs.length - 1 ? ETC_TH.acc : 'var(--surface)'} stroke={ETC_TH.acc} strokeWidth="2" />
              ))}
            </svg>
            <div className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--mute)' }}>
              {shown.map((p, i) => (
                <span key={i}>{md(p.date)}</span>
              ))}
            </div>
          </>
        )}
      </section>

      {!open ? (
        <button onClick={() => setOpen(true)} aria-expanded="false" style={{ borderRadius: 14, border: '1.5px solid var(--line)', background: 'var(--surface)', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', minHeight: 44 }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: '#fff', background: ETC_TH.acc, borderRadius: 6, padding: '2px 7px', flexShrink: 0 }}>{L('메모', 'Notes')}</span>
          <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 700, color: summary ? 'var(--ink2)' : 'var(--mute)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{summary || (free === false ? L('머신 회사 · 높낮이 조절', 'Machine brand · settings') : L('높낮이 조절 · 메모', 'Settings · notes'))}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B7684" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      ) : (
        <section aria-label={L('메모', 'Notes')} style={{ borderRadius: 16, border: '1.5px solid var(--line)', padding: '12px 14px 14px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button onClick={() => (brandBuf !== null && free === false && applyBrand(brandBuf), setOpen(false))} aria-expanded="true" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: '#fff', background: ETC_TH.acc, borderRadius: 6, padding: '2px 7px' }}>{L('메모', 'Notes')}</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--sub)', display: 'flex', alignItems: 'center', gap: 2 }}>
              {L('접기', 'Close')}
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6B7684" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 15l6-6 6 6" />
              </svg>
            </span>
          </button>
          {free === false && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {label(L('머신 회사', 'Machine brand'))}
            <input
              value={brandBuf ?? item.brand ?? ''}
              onChange={(e) => setBrandBuf(e.target.value)}
              onBlur={() => brandBuf !== null && applyBrand(brandBuf)}
              onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
              placeholder={L('예: 파나타', 'e.g. Panatta')}
              aria-label={L('머신 회사', 'Machine brand')}
              style={field}
            />
            {brands.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {brands.map((b) => {
                  const on = (item.brand ?? '') === b && brandBuf === null
                  return (
                    <button key={b} aria-pressed={on} onClick={() => applyBrand(on ? '' : b)} style={{ height: 32, padding: '0 12px', borderRadius: 16, border: `1.5px solid ${on ? ETC_TH.acc : 'var(--line)'}`, background: on ? ETC_TH.acc : 'var(--surface)', color: on ? '#fff' : 'var(--ink2)', fontSize: 13, fontWeight: 700 }}>
                      {b}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          )}
          {free === false && undo && undo.brand === item.brand && (
            <div style={{ borderRadius: 12, background: ETC_TH.tint, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: ETC_TH.text }}>{L(`${undo.brand}로 한 지난 기록을 불러왔어요`, `Loaded your last ${undo.brand} log`)}</span>
                <span className="num" style={{ fontSize: 12, color: 'var(--sub)' }}>
                  {md(undo.date)} · {undo.sets.filter((r) => r.type !== 'W').map((r) => fmt(r.weight)).join(' · ')}
                  {undo.unit}
                </span>
              </span>
              <button
                onClick={() => {
                  onPatch(undo.prev)
                  setUndo(null)
                }}
                style={{ fontSize: 13, fontWeight: 800, color: ETC_TH.text, whiteSpace: 'nowrap', height: 32 }}
              >
                {L('되돌리기', 'Undo')}
              </button>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {label(L('높낮이·위치 조절', 'Seat & pad settings'))}
            {adj.map((x, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 88px 32px', gap: 6, alignItems: 'center' }}>
                <input value={x.name} onChange={(e) => setAdj(adj.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} placeholder={L('예: 의자 높이', 'e.g. Seat')} aria-label={L('조절 이름', 'Setting name')} style={field} />
                <input value={x.value} onChange={(e) => setAdj(adj.map((y, j) => (j === i ? { ...y, value: e.target.value } : y)))} placeholder="3" aria-label={L('조절 값', 'Setting value')} className="num" style={{ ...field, textAlign: 'center', fontSize: 17, fontWeight: 800 }} />
                <button aria-label={L('이 칸 지우기', 'Remove')} onClick={() => setAdj(adj.filter((_, j) => j !== i))} style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--mute)' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            ))}
            <button onClick={() => setAdj([...adj, { name: '', value: '' }])} style={{ height: 40, borderRadius: 12, border: '1.5px dashed var(--line2)', fontSize: 14, fontWeight: 700, color: 'var(--sub)' }}>
              {L('+ 조절 칸 추가', '+ Add setting')}
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {label(L('메모', 'Notes'))}
            <textarea value={item.memo ?? ''} onChange={(e) => onPatch({ memo: e.target.value || undefined })} rows={2} aria-label={L('메모', 'Notes')} style={{ borderRadius: 12, background: 'var(--fill)', border: 'none', padding: '11px 12px', fontSize: 15, color: 'var(--ink)', fontFamily: 'inherit', resize: 'none', outline: 'none' }} />
          </div>
        </section>
      )}
    </>
  )
}
