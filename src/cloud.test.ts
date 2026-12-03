// 동기화: 다른 기기가 바꾼 클라우드 기록을 말없이 덮어쓰지 않는지
import { beforeEach, expect, test, vi } from 'vitest'

type Row = { user_id: string; data: any; updated_at: string }
let row: Row | null = null
const UID = 'u1'

// 가짜 Supabase: user_data 한 줄만
vi.mock('@supabase/supabase-js', () => {
  const q = (op: 'select' | 'insert' | 'update', val?: Row) => {
    const eqs: Record<string, string> = {}
    const run = () => {
      if (op === 'insert') {
        if (row) return { data: null, error: { code: '23505' } }
        row = { ...val!, updated_at: new Date(val!.updated_at).toISOString() }
        return { data: [{ user_id: UID }], error: null }
      }
      if (op === 'update') {
        if (!row || new Date(row.updated_at).getTime() !== new Date(eqs.updated_at).getTime()) return { data: [], error: null }
        row = { ...val! }
        return { data: [{ user_id: UID }], error: null }
      }
      return { data: row ? { data: row.data, updated_at: row.updated_at } : null, error: null }
    }
    const b: any = {
      eq: (k: string, v: string) => ((eqs[k] = v), b),
      select: () => b,
      maybeSingle: async () => run(),
      then: (ok: any, ko: any) => Promise.resolve(run()).then(ok, ko),
    }
    return b
  }
  const session = { user: { id: UID, identities: [], app_metadata: {} } }
  return {
    createClient: () => ({
      from: (t: string) =>
        t === 'user_data'
          ? { select: () => q('select'), insert: (v: Row) => q('insert', v), update: (v: Row) => q('update', v) }
          : { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) },
      auth: { getSession: async () => ({ data: { session } }), onAuthStateChange: () => {} },
    }),
  }
})

beforeEach(() => {
  const m = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => m.set(k, v),
    removeItem: (k: string) => m.delete(k),
  })
  vi.stubGlobal('document', { addEventListener: () => {} })
})

test('다른 기기가 바꾼 뒤 이 기기에서 바꾸면 덮어쓰지 않고 묻는다', async () => {
  const cloud = await import('./cloud')
  const store = await import('./store')
  cloud.startCloud()
  await vi.waitFor(() => expect(row).not.toBeNull()) // 첫 동기화: 빈 클라우드에 올림

  // 다른 기기가 클라우드를 바꿈
  row = { ...row!, data: { ...row!.data, settings: { ...row!.data.settings, bar: 15 } }, updated_at: new Date(Date.now() + 5000).toISOString() }
  // 이 기기도 (받기 전에) 바꿈
  store.setState((x) => ({ ...x, settings: { ...x.settings, bar: 25 } }))
  await cloud.push()
  expect(row!.data.settings.bar).toBe(15)

  // 이 기기 기록을 고르면 그때 덮어쓴다
  await cloud.choose('local')
  expect(row!.data.settings.bar).toBe(25)

  // 다른 기기만 바꿨으면 받는다
  row = { ...row!, data: { ...row!.data, settings: { ...row!.data.settings, bar: 10 } }, updated_at: new Date(Date.now() + 9000).toISOString() }
  await cloud.pull()
  expect(store.getState().settings.bar).toBe(10)
})

test('친구 요약의 미라클(티어 9)은 서버 명단에 있을 때만 믿는다', async () => {
  const { checkMiracle } = await import('./friends')
  const f = { user_id: 'f', nickname: '', gym: '', status: 'accepted' as const, incoming: false, summary: { v: 1 as const, tier: 9, dots: 320, total: 0, lifts: { S: 0, B: 0, D: 0 }, week: 0, last: null, month: 0, trend: [] } }
  expect(checkMiracle({ ...f, miracle: false }).summary?.tier).toBe(4) // DOTS 320 = 플래티넘
  expect(checkMiracle({ ...f, miracle: true }).summary?.tier).toBe(9)
})
