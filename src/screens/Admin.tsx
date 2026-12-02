// 관리자 화면: 사용자 전체 요약 (관리자 계정만, 서버 함수 admin_users)
import { useEffect, useState } from 'react'
import type { Go } from '../App'
import type { AdminRow } from '../cloud'
import { adminDeleteNotice, adminPostNotice, loadNotices, adminSetMiracle, adminUsers, useCloud, useNotices } from '../cloud'
import type { Notice } from '../cloud'
import { KIND_COLOR, kindName } from './Notices'
import { L } from '../i18n'
import type { LiftKey } from '../logic/program'
import { programOf } from '../logic/programs'
import { MIRACLE, PEARL, PEARL_LINE, TIERS, asMiracle, tierInfo } from '../logic/tiers'

const PEARL_BG = `linear-gradient(90deg, ${PEARL.join(', ')})`
import type { AppState } from '../store'
import { setState, today, useApp } from '../store'
import { CARD_ORDER, TH, fmt, md } from '../theme'
import { SegToggle } from '../ui'
import { Badge } from './Tier'

const DAY = 86400000
const total = (d: AppState) => CARD_ORDER.reduce((a, k) => a + (d.lifts[k]?.oneRM ?? 0), 0)
const tierOfUser = (d: AppState, miracle = false) => {
  const b = d.settings?.body
  if (!b || !d.onboarded) return null
  const t = tierInfo(total(d), b.weight, b.sex, d.settings.unit)
  return miracle ? asMiracle(t) : t
}
const lastSession = (d: AppState) => d.sessions?.reduce<string | null>((a, x) => (!a || x.date > a ? x.date : a), null) ?? null
const daysAgo = (date: string) => Math.round((new Date(today()).getTime() - new Date(date).getTime()) / DAY)
const ago = (iso: string | null) => {
  if (!iso) return '–'
  const n = daysAgo(iso.slice(0, 10))
  return n <= 0 ? L('오늘', 'Today') : n === 1 ? L('어제', 'Yesterday') : L(`${n}일 전`, `${n}d ago`)
}

export default function Admin({ go }: { go: Go }) {
  const cloud = useCloud()
  const miracleSet = useApp().settings.miracle
  const [rows, setRows] = useState<AdminRow[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = () =>
    adminUsers()
      .then(setRows)
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)))
  useEffect(() => {
    void load()
  }, [])
  const me = rows?.find((r) => r.user_id === cloud.session?.user.id)
  /** 미라클 주기·빼기 */
  const toggleMiracle = async (r: AdminRow) => {
    setBusy(r.user_id)
    try {
      await adminSetMiracle(r.user_id, !r.miracle)
      await load()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
    setBusy(null)
  }

  const users = rows ?? []
  const withData = users.filter((r) => r.data?.onboarded)
  const active7 = withData.filter((r) => {
    const l = r.data && lastSession(r.data)
    return l !== null && l !== undefined && daysAgo(l) <= 7
  })
  const totals = withData.map((r) => total(r.data as AppState)).filter((t) => t > 0)
  const avg = totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : 0
  const ALL = [...TIERS, MIRACLE]
  const tierCount = ALL.map((t) => withData.filter((r) => tierOfUser(r.data as AppState, r.miracle)?.tier.i === t.i).length)
  const maxCount = Math.max(1, ...tierCount)

  const card = (label: string, value: string) => (
    <div style={{ padding: '14px 16px', borderRadius: 16, background: 'var(--fill2)', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 13, color: 'var(--sub)' }}>{label}</span>
      <span className="num" style={{ fontSize: 24, fontWeight: 800 }}>
        {value}
      </span>
    </div>
  )

  return (
    <div className="screen" style={{ background: 'var(--bg)' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '12px 12px 8px 8px' }}>
        <button aria-label={L('설정으로', 'Back to settings')} onClick={() => go({ name: 'menu' })} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#191F28" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>{L('관리자', 'Admin')}</h1>
      </header>
      <main className="scroll" style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '4px 20px var(--safe-bot)' }}>
        <NoticeWriter />
        {/* 내 미라클 티어: 아직 없으면 나에게 주기, 있으면 켬/끔 */}
        {cloud.session && (
          <section style={{ minHeight: 64, padding: '0 16px', borderRadius: 16, background: 'var(--fill2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap' }}>
              <Badge tier={MIRACLE} size={26} inner={false} />
              {L('내 미라클 티어', 'My Miracle tier')}
            </span>
            {cloud.miracle ? (
              <SegToggle options={[L('켬', 'On'), L('끔', 'Off')]} value={miracleSet === false ? L('끔', 'Off') : L('켬', 'On')} onChange={(v) => setState((x) => ({ ...x, settings: { ...x.settings, miracle: v === L('켬', 'On') } }))} minWidth={52} height={38} />
            ) : (
              <button
                disabled={!me || busy !== null}
                onClick={() => me && void toggleMiracle(me)}
                style={{ height: 38, padding: '0 14px', borderRadius: 10, background: PEARL_BG, boxShadow: `inset 0 0 0 1.5px ${PEARL_LINE}`, color: '#5E5672', fontSize: 14, fontWeight: 800, opacity: !me || busy !== null ? 0.5 : 1 }}
              >
                {L('나에게 주기', 'Grant to me')}
              </button>
            )}
          </section>
        )}
        {err && (
          <p style={{ padding: 16, borderRadius: 14, background: 'var(--fill2)', fontSize: 14, lineHeight: 1.6, color: '#D92B3A' }}>
            {L('불러오지 못했어요. 관리자 계정인지, Supabase에 admin.sql·miracle.sql을 실행했는지 확인해 주세요.', 'Could not load. Check the admin account, admin.sql and miracle.sql.')}
            <br />
            <span style={{ color: 'var(--mute)', fontSize: 12 }}>{err}</span>
          </p>
        )}
        {!rows && !err && <p style={{ padding: 24, textAlign: 'center', color: 'var(--mute)' }}>{L('불러오는 중…', 'Loading…')}</p>}
        {rows && (
          <>
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {card(L('가입한 사용자', 'Signed up'), `${users.length}`)}
              {card(L('기록 있는 사용자', 'With data'), `${withData.length}`)}
              {card(L('최근 7일 훈련', 'Trained in 7 days'), `${active7.length}`)}
              {card(L('평균 3대', 'Average total'), avg ? `${fmt(Math.round(avg))}kg` : '–')}
            </section>

            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800 }}>{L('티어 분포', 'Tiers')}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '14px 16px', borderRadius: 16, background: 'var(--fill2)' }}>
                {[...ALL].reverse().map((t) => {
                  const n = tierCount[t.i]
                  return (
                    <div key={t.i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Badge tier={t} size={20} inner={false} />
                      <span style={{ width: 56, fontSize: 13, fontWeight: 600 }}>{t.name()}</span>
                      <span style={{ flex: 1, height: 10, borderRadius: 5, background: 'var(--line)', overflow: 'hidden' }}>
                        <span style={{ display: 'block', width: `${(n / maxCount) * 100}%`, height: '100%', borderRadius: 5, background: t.i === 9 ? PEARL_BG : t.i === 6 ? 'var(--ink)' : t.color }} />
                      </span>
                      <span className="num" style={{ width: 28, textAlign: 'right', fontSize: 13, fontWeight: 700 }}>
                        {n}
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>

            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 style={{ fontSize: 18, fontWeight: 800 }}>{L('사용자', 'Users')}</h2>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {users.map((r) => {
                  const d = r.data
                  const b = d?.settings?.body
                  const t = d ? tierOfUser(d, r.miracle) : null
                  const u = d?.settings?.unit ?? 'kg'
                  const isOpen = open === r.user_id
                  const name = r.email || `${r.provider ?? ''} · ${r.user_id.slice(0, 8)}`
                  const last = d ? lastSession(d) : null
                  return (
                    <li key={r.user_id}>
                      <button onClick={() => setOpen(isOpen ? null : r.user_id)} aria-expanded={isOpen} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 14px', borderRadius: 14, background: 'var(--fill2)', textAlign: 'left' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
                          {t ? <Badge tier={t.tier} size={28} /> : <span style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--line)' }} />}
                          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                            <span className="num" style={{ fontSize: 12, color: 'var(--sub)' }}>
                              {b ? `${b.sex === 'f' ? L('여', 'F') : L('남', 'M')} · ${b.height}cm · ${fmt(b.weight)}${u}` : L('정보 없음', 'No profile')}
                              {d?.onboarded ? ` · 3대 ${fmt(total(d))}${u}` : ''}
                            </span>
                          </span>
                          <span style={{ fontSize: 12, color: 'var(--mute)', whiteSpace: 'nowrap' }}>{ago(r.updated_at)}</span>
                        </span>
                        {isOpen && d && (
                          <span className="num" style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, paddingTop: 8, borderTop: '1px solid var(--line)', width: '100%' }}>
                            <span style={{ display: 'flex', gap: 12 }}>
                              {(['B', 'D', 'S'] as LiftKey[]).map((k) => (
                                <span key={k}>
                                  <b style={{ color: TH[k].text }}>{k}</b> {fmt(d.lifts[k]?.oneRM ?? 0)}
                                </span>
                              ))}
                            </span>
                            <span style={{ color: 'var(--sub)' }}>
                              {t ? `${t.tier.name()} · DOTS ${Math.round(t.score)} · ` : ''}
                              {programOf(d.settings?.program).name()}
                            </span>
                            <span style={{ color: 'var(--sub)' }}>
                              {L('훈련', 'Sessions')} {d.sessions?.length ?? 0}
                              {L('회', '')} · {L('테스트', 'Tests')} {d.tests?.length ?? 0}
                              {L('회', '')}
                              {last ? ` · ${L('마지막 훈련', 'Last')} ${md(last)}` : ''}
                            </span>
                            <span style={{ color: 'var(--mute)' }}>
                              {L('가입', 'Joined')} {md(r.created_at.slice(0, 10))} · {r.provider ?? ''}
                            </span>
                          </span>
                        )}
                      </button>
                      {isOpen && (
                        <button
                          disabled={busy === r.user_id}
                          onClick={() => void toggleMiracle(r)}
                          style={{ marginTop: 6, width: '100%', height: 44, borderRadius: 12, background: r.miracle ? 'var(--fill2)' : PEARL_BG, boxShadow: r.miracle ? undefined : `inset 0 0 0 1.5px ${PEARL_LINE}`, color: r.miracle ? 'var(--ink)' : '#5E5672', fontSize: 15, fontWeight: 800, opacity: busy === r.user_id ? 0.5 : 1 }}
                        >
                          {r.miracle ? L('미라클 빼기', 'Remove Miracle') : L('미라클 티어 주기', 'Grant Miracle tier')}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
            <p style={{ fontSize: 12, lineHeight: 1.6, color: 'var(--mute)' }}>
              {L('개인정보처리방침 2번에 적은 목적(문의 대응, 앱 개선, 익명 통계)으로만 열람해 주세요. 개별 기록을 캡처하거나 공유하지 않아요.', 'View only for the purposes in the privacy policy.')}
            </p>
          </>
        )}
      </main>
    </div>
  )
}

/** 공지 보내기: 종류 · 제목 · 내용 → 모든 사용자 알림. 아래에 보낸 공지 (지우기) */
function NoticeWriter() {
  const list = useNotices()
  const [kind, setKind] = useState<Notice['kind']>('update')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [delAsk, setDelAsk] = useState<string | null>(null)
  useEffect(() => {
    void loadNotices(true)
  }, [])
  const ok = title.trim().length > 0 && !busy
  const field = { borderRadius: 12, background: 'var(--fill)', border: 'none', padding: '13px 14px', fontSize: 16, color: 'var(--ink)', outline: 'none', fontFamily: 'inherit', width: '100%', boxSizing: 'border-box' } as const
  const lab = (t: string) => <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--sub)' }}>{t}</span>
  const fail = (e: unknown) => setMsg(`${L('실패했어요. Supabase에 notices.sql을 실행했는지 확인해 주세요.', 'Failed. Did you run notices.sql?')} (${e instanceof Error ? e.message : String(e)})`)
  return (
    <>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12, borderRadius: 18, border: '1.5px solid var(--line)', padding: 16 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800 }}>{L('공지 보내기', 'Send a notice')}</h2>
        <div role="group" style={{ display: 'flex', background: 'var(--fill)', borderRadius: 10, padding: 3 }}>
          {(['update', 'notice'] as const).map((k) => {
            const on = k === kind
            return (
              <button key={k} aria-pressed={on} onClick={() => setKind(k)} style={{ flex: 1, height: 38, borderRadius: 8, fontSize: 14, background: on ? 'var(--pill)' : 'transparent', fontWeight: on ? 700 : 500, color: on ? 'var(--ink)' : 'var(--sub)', boxShadow: on ? '0 1px 2px rgba(0,0,0,0.08)' : undefined }}>
                {kindName(k)}
              </button>
            )
          })}
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {lab(L('제목', 'Title'))}
          <input value={title} onChange={(e) => setTitle(e.target.value)} style={{ ...field, height: 48, fontWeight: 600 }} />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {lab(L('내용', 'Message'))}
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} style={{ ...field, lineHeight: 1.55, resize: 'vertical' }} />
        </label>
        {msg && <p style={{ fontSize: 13, lineHeight: 1.5, color: msg.startsWith('✓') ? 'var(--sub)' : '#D92B3A' }}>{msg}</p>}
        <button
          disabled={!ok}
          onClick={async () => {
            setBusy(true)
            setMsg(null)
            try {
              await adminPostNotice(kind, title.trim(), body.trim())
              setTitle('')
              setBody('')
              setMsg(L('✓ 보냈어요', '✓ Sent'))
            } catch (e) {
              fail(e)
            }
            setBusy(false)
          }}
          style={{ height: 56, borderRadius: 14, background: ok ? 'var(--ink)' : 'var(--fill)', color: ok ? 'var(--onInk)' : 'var(--mute)', fontSize: 17, fontWeight: 800 }}
        >
          {busy ? L('보내는 중…', 'Sending…') : L('모든 사용자에게 보내기', 'Send to everyone')}
        </button>
      </section>
      {list.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column' }}>
          <h2 style={{ fontSize: 16, fontWeight: 800, paddingBottom: 4 }}>{L('보낸 공지', 'Sent')}</h2>
          {list.map((n) => {
            const c = KIND_COLOR[n.kind] ?? KIND_COLOR.notice
            const asking = delAsk === n.id
            return (
              <div key={n.id} style={{ minHeight: 56, display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid var(--line)' }}>
                <span style={{ height: 22, padding: '0 8px', borderRadius: 6, background: c.bg, color: c.fg, fontSize: 12, fontWeight: 800, lineHeight: '22px', flexShrink: 0 }}>{kindName(n.kind)}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.title}</span>
                <span className="num" style={{ fontSize: 13, color: 'var(--mute)' }}>
                  {md(n.created_at.slice(0, 10))}
                </span>
                <button
                  onClick={async () => {
                    if (!asking) return setDelAsk(n.id)
                    setDelAsk(null)
                    try {
                      await adminDeleteNotice(n.id)
                    } catch (e) {
                      fail(e)
                    }
                  }}
                  style={{ height: 32, padding: '0 10px', borderRadius: 8, background: asking ? '#D92B3A' : 'var(--fill)', color: asking ? '#fff' : 'var(--ink2)', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}
                >
                  {asking ? L('정말 삭제', 'Delete?') : L('삭제', 'Delete')}
                </button>
              </div>
            )
          })}
        </section>
      )}
    </>
  )
}
