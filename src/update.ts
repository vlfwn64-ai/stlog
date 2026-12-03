import { getState } from './store'

/**
 * 새 버전 확인: 앱으로 돌아올 때마다 서버의 index.html을 새로 받아
 * 지금 돌고 있는 코드 파일(assets/index-해시.js)과 다르면 새로고침한다.
 * 홈 화면 앱(아이폰)은 내렸다 올려도 새로 열리지 않아서, 이게 없으면 예전 버전이 계속 보인다.
 * 운동 기록 중(3대·자유 훈련)에는 새로고침하지 않는다 (끝나고 돌아오면 그때 바뀜).
 */
const scriptOf = (html: string) => html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/)?.[1] ?? null

const current = () => {
  const el = document.querySelector<HTMLScriptElement>('script[type="module"][src]')
  return el ? new URL(el.src, location.href).pathname : null
}

let checking = false
let last = 0

async function check() {
  if (checking || Date.now() - last < 30_000) return
  checking = true
  last = Date.now()
  try {
    const mine = current()
    if (!mine) return
    const res = await fetch(`${import.meta.env.BASE_URL}?v=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return
    const src = scriptOf(await res.text())
    if (!src) return
    const latest = new URL(src, location.origin + import.meta.env.BASE_URL).pathname
    if (latest !== mine && !getState().active && !getState().etcActive) location.reload()
  } catch {
    // 오프라인 등: 다음에 다시
  } finally {
    checking = false
  }
}

export function watchForUpdates() {
  if (!import.meta.env.PROD) return
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void check()
  })
  window.addEventListener('focus', () => void check())
}
