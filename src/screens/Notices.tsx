// 알림: 개발자가 보낸 업데이트 소식·공지 (홈 티어 카드 오른쪽 위 귀퉁이의 종)
import { useEffect, useState } from 'react'
import type { Go } from '../App'
import type { Notice } from '../cloud'
import { loadNotices, useNotices } from '../cloud'
import { L } from '../i18n'
import { setState, useApp } from '../store'

export const KIND_COLOR: Record<Notice['kind'], { bg: string; fg: string }> = {
  update: { bg: '#E8F3FF', fg: '#1B64DA' },
  notice: { bg: '#EEF0F3', fg: '#3F4654' },
}
export const kindName = (k: Notice['kind']) => (k === 'update' ? L('업데이트', 'Update') : L('공지', 'Notice'))
export const noticeDate = (iso: string) => {
  const d = new Date(iso)
  return L(`${d.getMonth() + 1}월 ${d.getDate()}일`, d.toLocaleDateString('en', { month: 'short', day: 'numeric' }))
}

const BellIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#191F28" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z" />
    <path d="M10 19a2 2 0 0 0 4 0" />
  </svg>
)

/** 안 읽은 알림 수 */
export function useUnread() {
  const list = useNotices()
  const seen = useApp().settings.noticeSeen ?? ''
  return list.filter((n) => n.created_at > seen).length
}

const NW = 84
const NH = 62
const R = 22

/** 카드 오른쪽 위 귀퉁이를 파낸 자리 + 종 (카드는 position: relative) */
export function NoticeNotch({ go }: { go: Go }) {
  const unread = useUnread()
  useEffect(() => {
    void loadNotices()
  }, [])
  const corner = (pos: React.CSSProperties) => <span aria-hidden="true" style={{ position: 'absolute', width: R, height: R, background: `radial-gradient(circle at 0 100%, transparent ${R - 0.5}px, var(--bg) ${R}px)`, ...pos }} />
  return (
    <>
      <span aria-hidden="true" style={{ position: 'absolute', top: 0, right: 0, width: NW, height: NH, background: 'var(--bg)', borderBottomLeftRadius: R }} />
      {corner({ top: 0, right: NW })}
      {corner({ top: NH, right: 0 })}
      <BellButton go={go} unread={unread} style={{ position: 'absolute', top: 4, right: 0, width: NW - 12, height: NH - 12 }} />
    </>
  )
}

export function BellButton({ go, unread, style }: { go: Go; unread: number; style?: React.CSSProperties }) {
  return (
    <button
      onClick={() => go({ name: 'notices' })}
      aria-label={unread ? L(`알림 · 새 소식 ${unread}개`, `Notifications · ${unread} new`) : L('알림', 'Notifications')}
      style={{ borderRadius: 18, background: 'var(--fill2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, position: 'relative', ...style }}
    >
      <BellIcon />
      {unread > 0 && <span style={{ position: 'absolute', top: 11, right: 22, width: 9, height: 9, borderRadius: 5, background: '#F04452', border: '2px solid var(--fill2)', boxSizing: 'content-box' }} />}
    </button>
  )
}

/** 알림 화면: 새 글이 위. 열면 다 읽은 것으로 */
export default function Notices({ go }: { go: Go }) {
  const list = useNotices()
  const seen = useApp().settings.noticeSeen ?? ''
  // 들어올 때 기준으로 새 글 표시 (열자마자 읽음 처리되어도 점은 이번에는 보인다)
  const [was] = useState(seen)
  useEffect(() => {
    void loadNotices(true)
  }, [])
  useEffect(() => {
    const newest = list[0]?.created_at
    if (newest && newest > (seen ?? '')) setState((x) => ({ ...x, settings: { ...x.settings, noticeSeen: newest } }))
  }, [list, seen])
  return (
    <div className="screen" style={{ background: 'var(--bg)' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '12px 12px 8px 8px' }}>
        <button aria-label={L('홈으로', 'Home')} onClick={() => go({ name: 'home' })} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#191F28" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>{L('알림', 'Notifications')}</h1>
      </header>
      <main className="scroll" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 20px var(--safe-bot)' }}>
        {list.length === 0 && <p style={{ padding: '32px 0', textAlign: 'center', fontSize: 14, color: 'var(--mute)' }}>{L('아직 알림이 없어요', 'No notifications yet')}</p>}
        {list.map((n) => {
          const c = KIND_COLOR[n.kind] ?? KIND_COLOR.notice
          return (
            <article key={n.id} style={{ borderRadius: 16, background: 'var(--fill2)', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ height: 22, padding: '0 8px', borderRadius: 6, background: c.bg, color: c.fg, fontSize: 12, fontWeight: 800, lineHeight: '22px' }}>{kindName(n.kind)}</span>
                {n.created_at > was && <span aria-label={L('새 글', 'New')} style={{ width: 8, height: 8, borderRadius: 4, background: '#F04452' }} />}
                <span className="num" style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--mute)' }}>
                  {noticeDate(n.created_at)}
                </span>
              </div>
              <h2 style={{ fontSize: 17, fontWeight: 800 }}>{n.title}</h2>
              {n.body && <p style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--ink2)', whiteSpace: 'pre-line' }}>{n.body}</p>}
            </article>
          )
        })}
      </main>
    </div>
  )
}
