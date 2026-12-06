// 친구 탭 (하단 맨 왼쪽) + 1:1 비교
// 서로 수락한 친구끼리 티어·DOTS·3대·이번 주만 본다. 체중·세트·메모는 안 보인다.
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Go } from '../App'
import type { Provider } from '../cloud'
import { cloudReady, signIn, useCloud } from '../cloud'
import type { Friend, Me, Summary } from '../friends'
import { clearInvite, inviteLink, loadFriends, makeSummary, pendingInvite, removeFriend, requestFriend, respondFriend, saveMe, useFriends } from '../friends'
import { L } from '../i18n'
import { MIRACLE, TIERS } from '../logic/tiers'
import type { Big3 } from '../logic/program'
import { useApp } from '../store'
import { fmt, md, TH } from '../theme'
import { Sheet } from '../ui'
import { LoginButtons } from './Account'
import { Badge } from './Tier'

const LB = 2.20462
const tierOfNum = (i: number) => (i >= 9 ? MIRACLE : TIERS[i] ?? TIERS[0])
const sameGym = (a?: string, b?: string) => {
  const n = (x?: string) => (x ?? '').replace(/\s+/g, '').toLowerCase()
  return !!n(a) && n(a) === n(b)
}
const daysAgo = (d: string | null) => {
  if (!d) return '–'
  const t = new Date()
  const n = Math.round((new Date(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`).getTime() - new Date(d).getTime()) / 86400000)
  return n <= 0 ? L('오늘', 'Today') : n === 1 ? L('어제', 'Yesterday') : L(`${n}일 전`, `${n}d ago`)
}
const times = (n: number) => L(`${n}회`, `${n}×`)

const field: CSSProperties = { borderRadius: 12, background: 'var(--fill)', border: 'none', padding: '14px', fontSize: 15, color: 'var(--ink)', outline: 'none', fontFamily: 'inherit', width: '100%', boxSizing: 'border-box' }
const big: CSSProperties = { height: 56, borderRadius: 14, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 17, fontWeight: 700 }

function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <span style={{ width: size, height: size, borderRadius: size / 2, flexShrink: 0, background: 'var(--fill)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.4, fontWeight: 700, color: 'var(--ink2)' }}>
      {(name || '?').slice(0, 1)}
    </span>
  )
}

function GymTag() {
  return <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: '#E8F3FF', color: '#1B64DA', fontSize: 11, fontWeight: 700, lineHeight: '20px', flexShrink: 0 }}>{L('같은 헬스장', 'Same gym')}</span>
}

/** 닉네임·헬스장 입력 (처음 + 고치기) */
function ProfileForm({ me, onDone }: { me: Me | null; onDone?: () => void }) {
  const [name, setName] = useState(me?.nickname ?? '')
  const [gym, setGym] = useState(me?.gym ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  const ok = name.trim().length > 0 && !busy
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <input value={name} maxLength={12} onChange={(e) => setName(e.target.value)} placeholder={L('닉네임', 'Nickname')} style={{ ...field, fontWeight: 700 }} />
      <input value={gym} maxLength={30} onChange={(e) => setGym(e.target.value)} placeholder={L('다니는 헬스장 (선택)', 'Your gym (optional)')} style={field} />
      {err && <span style={{ fontSize: 13, fontWeight: 600, color: '#D92B3A', padding: '0 4px' }}>{L('저장하지 못했어요', 'Couldn’t save')}</span>}
      <button
        disabled={!ok}
        onClick={async () => {
          setBusy(true)
          const r = await saveMe(name, gym)
          setBusy(false)
          setErr(!r)
          if (r) onDone?.()
        }}
        style={{ ...big, opacity: ok ? 1 : 0.4 }}
      >
        {me ? L('저장', 'Save') : L('시작하기', 'Start')}
      </button>
    </div>
  )
}

/** 친구 추가: 내 코드·초대 링크 + 코드 입력 */
function AddSheet({ me, onClose }: { me: Me; onClose: () => void }) {
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const link = inviteLink(me.code)
  const share = async () => {
    const text = L(`ST LOG에서 친구해요! 코드 ${me.code}`, `Be my friend on ST LOG! Code ${me.code}`)
    try {
      if (navigator.share) return await navigator.share({ title: 'ST LOG', text, url: link })
    } catch {
      return
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${link}`)
      setCopied(true)
    } catch {
      /* 무시 */
    }
  }
  const MSG: Record<string, string> = {
    sent: L('신청을 보냈어요', 'Request sent'),
    accepted: L('친구가 됐어요', 'You’re now friends'),
    already: L('이미 친구이거나 신청했어요', 'Already friends or requested'),
    self: L('내 코드예요', 'That’s your code'),
    none: L('없는 코드예요', 'Code not found'),
    error: L('보내지 못했어요', 'Couldn’t send'),
  }
  return (
    <Sheet onClose={onClose} eyebrow={L('친구 추가', 'Add friend')} title={L('코드로 친구 맺기', 'Add by code')}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '16px 18px', borderRadius: 16, background: 'var(--fill2)' }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--sub)' }}>{L('내 코드', 'My code')}</span>
          <span className="num" style={{ fontSize: 28, fontWeight: 700, letterSpacing: 2 }}>
            {me.code}
          </span>
        </span>
        <button onClick={() => void share()} style={{ height: 44, padding: '0 16px', borderRadius: 12, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 15, fontWeight: 700 }}>
          {copied ? L('복사했어요', 'Copied') : L('초대 링크', 'Invite link')}
        </button>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          value={code}
          maxLength={6}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''))
            setMsg(null)
          }}
          placeholder={L('친구 코드 6자리', '6-digit friend code')}
          style={{ ...field, flex: 1, fontWeight: 700, letterSpacing: 2 }}
        />
        <button
          disabled={code.length !== 6}
          onClick={async () => {
            const r = await requestFriend(code)
            setMsg(MSG[r])
            if (r === 'sent' || r === 'accepted') setCode('')
          }}
          style={{ width: 88, flexShrink: 0, height: 52, borderRadius: 12, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 15, fontWeight: 700, opacity: code.length === 6 ? 1 : 0.4 }}
        >
          {L('신청', 'Send')}
        </button>
      </div>
      {msg && <span style={{ fontSize: 14, fontWeight: 700, padding: '0 4px' }}>{msg}</span>}
    </Sheet>
  )
}

function FriendRow({ name, gym, sum, u, onClick, me }: { name: string; gym: boolean; sum: Summary | null; u: string; onClick?: () => void; me?: boolean }) {
  const conv = (kg: number) => fmt(Math.round(u === 'lb' ? kg * LB : kg))
  const t = sum ? tierOfNum(sum.tier) : null
  return (
    <button onClick={onClick} disabled={!onClick} style={{ minHeight: 72, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', padding: '10px 0', borderBottom: me ? undefined : '1px solid var(--line)' }}>
      {t ? <Badge tier={t} size={44} /> : <Avatar name={name} />}
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <b style={{ fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</b>
          {gym && <GymTag />}
        </span>
        {sum && t && (
          <span className="num" style={{ fontSize: 13, fontWeight: 600, color: 'var(--sub)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            <b style={{ color: t.text }}>{t.name()}</b> · DOTS {Math.round(sum.dots)} · {L('3대', 'Total')} {conv(sum.total)}
            {u}
          </span>
        )}
      </span>
      {sum && (
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, flexShrink: 0 }}>
          <b className="num" style={{ fontSize: 15 }}>
            {times(sum.week)}
          </b>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--sub)' }}>{daysAgo(sum.last)}</span>
        </span>
      )}
    </button>
  )
}

export function FriendsTab({ go }: { go: Go }) {
  const cloud = useCloud()
  const f = useFriends()
  const s = useApp()
  const u = s.settings.unit
  const [add, setAdd] = useState(false)
  const [edit, setEdit] = useState(false)
  const [busy, setBusy] = useState<Provider | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const signed = !!cloud.session
  useEffect(() => {
    if (signed) void loadFriends()
  }, [signed])
  // 초대 링크로 들어왔으면 바로 신청
  useEffect(() => {
    const c = pendingInvite()
    if (!signed || !f.me || !c) return
    clearInvite()
    void requestFriend(c).then((r) => setToast(r === 'accepted' ? L('친구가 됐어요', 'You’re now friends') : r === 'sent' ? L('친구 신청을 보냈어요', 'Friend request sent') : r === 'self' ? L('내 초대 링크예요', 'That’s your own link') : null))
  }, [signed, f.me])

  const head = (right?: React.ReactNode) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
        {L('친구', 'Friends')}
        {/* 아직 베타 */}
        <span style={{ height: 22, padding: '0 8px', borderRadius: 6, background: 'var(--fill)', color: 'var(--sub)', fontSize: 12, fontWeight: 700, lineHeight: '22px' }}>{L('베타', 'Beta')}</span>
      </h1>
      {right}
    </div>
  )

  if (!cloudReady || !signed)
    return (
      <>
        {head()}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '20px 18px', borderRadius: 20, background: 'var(--fill2)' }}>
          <b style={{ fontSize: 17, lineHeight: 1.5 }}>{L('로그인하면 친구와 티어·이번 주 운동을 비교할 수 있어요', 'Sign in to compare tiers and this week with friends')}</b>
          {cloudReady && (
            <LoginButtons
              busy={busy}
              inSheet
              onPick={(p) => {
                setBusy(p)
                void signIn(p).catch(() => setBusy(null))
              }}
            />
          )}
        </div>
      </>
    )

  if (f.missing)
    return (
      <>
        {head()}
        <div style={{ padding: '20px 18px', borderRadius: 20, background: 'var(--fill2)', fontSize: 15, fontWeight: 700, lineHeight: 1.5 }}>{L('친구 기능을 준비하고 있어요', 'Friends is coming soon')}</div>
      </>
    )

  if (!f.me && !f.loaded) return head()

  if (!f.me)
    return (
      <>
        {head()}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '20px 18px', borderRadius: 20, background: 'var(--fill2)' }}>
          <b style={{ fontSize: 17, lineHeight: 1.5 }}>{L('친구에게 보일 이름을 정해 주세요', 'Pick a name friends will see')}</b>
          <ProfileForm me={null} />
        </div>
      </>
    )

  const me = f.me
  const mySum = makeSummary(s)
  const friends = f.list.filter((x) => x.status === 'accepted').sort((a, b) => (b.summary?.week ?? 0) - (a.summary?.week ?? 0) || (b.summary?.dots ?? 0) - (a.summary?.dots ?? 0))
  const incoming = f.list.filter((x) => x.status === 'pending' && x.incoming)
  const sent = f.list.filter((x) => x.status === 'pending' && !x.incoming)
  const top = friends[0]
  const myWeek = mySum?.week ?? 0

  return (
    <>
      {head(
        <button onClick={() => setAdd(true)} style={{ height: 40, padding: '0 14px', borderRadius: 12, background: 'var(--fill)', fontSize: 15, fontWeight: 700 }}>
          + {L('친구 추가', 'Add')}
        </button>,
      )}
      {toast && (
        <button onClick={() => setToast(null)} style={{ padding: '14px 16px', borderRadius: 14, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 15, fontWeight: 700, textAlign: 'left' }}>
          {toast}
        </button>
      )}

      {incoming.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 style={{ fontSize: 17, fontWeight: 700 }}>{L(`받은 신청 ${incoming.length}`, `Requests ${incoming.length}`)}</h2>
          {incoming.map((x) => (
            <div key={x.user_id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 16, background: 'var(--fill2)' }}>
              <Avatar name={x.nickname} size={40} />
              <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                <b style={{ fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.nickname}</b>
                {sameGym(me.gym, x.gym) && <GymTag />}
              </span>
              <button onClick={() => void respondFriend(x.user_id, false)} style={{ height: 38, padding: '0 12px', borderRadius: 10, background: 'var(--fill)', fontSize: 14, fontWeight: 700, color: 'var(--ink2)' }}>
                {L('거절', 'Decline')}
              </button>
              <button onClick={() => void respondFriend(x.user_id, true)} style={{ height: 38, padding: '0 14px', borderRadius: 10, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 14, fontWeight: 700 }}>
                {L('수락', 'Accept')}
              </button>
            </div>
          ))}
        </section>
      )}

      {/* 이번 주: 나와 가장 많이 한 친구 */}
      {top?.summary && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '16px 18px', borderRadius: 20, background: TH.B.tint }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: TH.B.deep }}>{L('이번 주', 'This week')}</span>
          <b className="num" style={{ fontSize: 17, lineHeight: 1.45 }}>
            {L(`나 ${myWeek}회 · ${top.nickname} ${top.summary.week}회`, `Me ${myWeek} · ${top.nickname} ${top.summary.week}`)}
            {top.summary.week > myWeek
              ? top.summary.week - myWeek === 1
                ? L(' — 한 번만 더 하면 동점', ' — one more to tie')
                : L(` — ${top.summary.week - myWeek}번 더 하면 동점`, ` — ${top.summary.week - myWeek} more to tie`)
              : myWeek > 0
                ? L(' — 내가 제일 많이 했어요', ' — you lead')
                : ''}
          </b>
        </div>
      )}

      <div style={{ padding: '4px 16px', borderRadius: 20, background: 'var(--fill2)' }}>
        <FriendRow me name={L(`${me.nickname} (나)`, `${me.nickname} (me)`)} gym={false} sum={mySum} u={u} onClick={() => setEdit(true)} />
      </div>

      <section style={{ display: 'flex', flexDirection: 'column' }}>
        <h2 style={{ fontSize: 17, fontWeight: 700, paddingBottom: 4 }}>{L(`친구 ${friends.length}명`, `${friends.length} friends`)}</h2>
        {friends.length === 0 && (
          <button onClick={() => setAdd(true)} style={{ marginTop: 8, padding: '20px 18px', borderRadius: 16, border: '1.5px dashed var(--line2)', fontSize: 15, fontWeight: 700, color: 'var(--ink2)' }}>
            {L('초대 링크로 첫 친구를 불러보세요', 'Invite your first friend')}
          </button>
        )}
        {friends.map((x) => (
          <FriendRow key={x.user_id} name={x.nickname} gym={sameGym(me.gym, x.gym)} sum={x.summary} u={u} onClick={() => go({ name: 'friend', id: x.user_id })} />
        ))}
      </section>

      {sent.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h2 style={{ fontSize: 17, fontWeight: 700 }}>{L('보낸 신청', 'Sent')}</h2>
          {sent.map((x) => (
            <div key={x.user_id} style={{ minHeight: 48, display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar name={x.nickname} size={32} />
              <b style={{ flex: 1, fontSize: 15 }}>{x.nickname}</b>
              <button onClick={() => void removeFriend(x.user_id)} style={{ height: 34, padding: '0 12px', borderRadius: 10, background: 'var(--fill)', fontSize: 13, fontWeight: 700, color: 'var(--ink2)' }}>
                {L('취소', 'Cancel')}
              </button>
            </div>
          ))}
        </section>
      )}

      {add && <AddSheet me={me} onClose={() => setAdd(false)} />}
      {edit && (
        <Sheet onClose={() => setEdit(false)} eyebrow={L('내 프로필', 'My profile')} title={L('친구에게 보이는 이름', 'Name friends see')}>
          <ProfileForm me={me} onDone={() => setEdit(false)} />
        </Sheet>
      )}
    </>
  )
}

/** 1:1 비교 (DOTS·종목·이번 주·한 달 성장, 체중은 숨김) */
export function FriendCompare({ id, go }: { id: string; go: Go }) {
  const f = useFriends()
  const s = useApp()
  const u = s.settings.unit
  const [ask, setAsk] = useState(false)
  const fr: Friend | undefined = f.list.find((x) => x.user_id === id)
  const mine = makeSummary(s)
  const back = () => go({ name: 'home', tab: 'friends' })
  if (!fr?.summary || !mine) {
    return (
      <div className="screen">
        <header style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 8px' }}>
          <button onClick={back} aria-label={L('뒤로', 'Back')} style={{ width: 44, height: 44, fontSize: 20 }}>
            ‹
          </button>
        </header>
      </div>
    )
  }
  const o = fr.summary
  const conv = (kg: number) => Math.round(u === 'lb' ? kg * LB : kg)
  const mt = tierOfNum(mine.tier)
  const ot = tierOfNum(o.tier)
  const ME = TH.B.acc
  const YOU = '#F59E0B'
  const rows: [string, number, number, string][] = [
    ['DOTS', Math.round(mine.dots), Math.round(o.dots), ''],
    ...(['B', 'D', 'S'] as Big3[]).map((k): [string, number, number, string] => [k === 'B' ? L('벤치', 'Bench') : k === 'D' ? L('데드', 'Deadlift') : L('스쿼트', 'Squat'), conv(mine.lifts[k]), conv(o.lifts[k]), u]),
    [L('이번 주', 'This week'), mine.week, o.week, L('회', '')],
    [L('한 달 성장', '1-mo gain'), Math.round((u === 'lb' ? mine.month * LB : mine.month) * 10) / 10, Math.round((u === 'lb' ? o.month * LB : o.month) * 10) / 10, u],
  ]
  // 추이 그래프 (두 사람 같은 축)
  const W = 320
  const H = 120
  const all = [...mine.trend, ...o.trend].map((x) => x[1])
  const lo = Math.min(...all) - 5
  const hi = Math.max(...all) + 5
  const n = Math.max(mine.trend.length, o.trend.length) - 1 || 1
  const line = (tr: [string, number][]) => tr.map(([, v], i) => `${(i / n) * (W - 16) + 8},${H - 8 - ((v - lo) / (hi - lo || 1)) * (H - 16)}`).join(' ')
  const col = (name: string, t: typeof mt, color: string) => (
    <span style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <Badge tier={t} size={64} />
      <b style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: color }} />
        {name}
      </b>
      <span style={{ fontSize: 13, fontWeight: 700, color: t.text }}>{t.name()}</span>
    </span>
  )
  return (
    <div className="screen">
      <header style={{ height: 56, display: 'flex', alignItems: 'center', gap: 4, padding: '0 8px' }}>
        <button onClick={back} aria-label={L('뒤로', 'Back')} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#191F28" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 style={{ fontSize: 17, fontWeight: 700 }}>{L(`나 vs ${fr.nickname}`, `Me vs ${fr.nickname}`)}</h1>
      </header>
      <main className="scroll" style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '8px 20px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '20px 8px', borderRadius: 20, background: 'var(--fill2)' }}>
          {col(L('나', 'Me'), mt, ME)}
          <b style={{ fontSize: 15, color: 'var(--faint)' }}>VS</b>
          {col(fr.nickname, ot, YOU)}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {rows.map(([k, a, b, unit]) => {
            const win = a === b ? 0 : a > b ? 1 : -1
            const sign = k === L('한 달 성장', '1-mo gain')
            const show = (v: number) => `${sign && v > 0 ? '+' : ''}${fmt(v)}${unit}`
            return (
              <div key={k} className="num" style={{ minHeight: 52, display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', borderBottom: '1px solid var(--line)' }}>
                <b style={{ fontSize: 17, fontWeight: win > 0 ? 700 : 600, color: win > 0 ? 'var(--ink)' : 'var(--sub)' }}>{show(a)}</b>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--sub)', textAlign: 'center', minWidth: 76 }}>{k}</span>
                <b style={{ fontSize: 17, fontWeight: win < 0 ? 700 : 600, color: win < 0 ? 'var(--ink)' : 'var(--sub)', textAlign: 'right' }}>{show(b)}</b>
              </div>
            )
          })}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '16px', borderRadius: 20, background: 'var(--fill2)' }}>
          <b style={{ fontSize: 15 }}>{L('DOTS 추이 · 3개월', 'DOTS · 3 months')}</b>
          <svg width="100%" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
            {[0.25, 0.5, 0.75].map((g) => (
              <line key={g} x1="8" x2={W - 8} y1={8 + g * (H - 16)} y2={8 + g * (H - 16)} stroke="var(--line)" strokeWidth="1" />
            ))}
            <polyline points={line(o.trend)} fill="none" stroke={YOU} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            <polyline points={line(mine.trend)} fill="none" stroke={ME} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <span className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, color: 'var(--sub)' }}>
            <span>{md(mine.trend[0][0])}</span>
            <span>{md(mine.trend[mine.trend.length - 1][0])}</span>
          </span>
        </div>
        <button onClick={() => setAsk(true)} style={{ height: 48, fontSize: 15, fontWeight: 700, color: '#D92B3A' }}>
          {L('친구 끊기', 'Remove friend')}
        </button>
      </main>
      {ask && (
        <Sheet onClose={() => setAsk(false)} eyebrow={L('친구', 'Friend')} title={L(`${fr.nickname}님과 친구를 끊을까요?`, `Remove ${fr.nickname}?`)}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setAsk(false)} style={{ width: 110, height: 56, borderRadius: 14, background: 'var(--fill)', fontSize: 15, fontWeight: 700, color: 'var(--ink2)' }}>
              {L('취소', 'Cancel')}
            </button>
            <button
              onClick={() => {
                void removeFriend(id)
                back()
              }}
              style={{ flex: 1, height: 56, borderRadius: 14, background: '#D92B3A', color: '#fff', fontSize: 17, fontWeight: 700 }}
            >
              {L('끊기', 'Remove')}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
