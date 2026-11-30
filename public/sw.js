// ST LOG 서비스 워커: 네트워크 우선, 실패하면 캐시
// v2: 페이지(HTML)는 브라우저 캐시를 거치지 않고 항상 새로 받는다
//     (GitHub Pages가 HTML을 10분 캐시해서 방금 배포한 게 안 보이던 문제)
const CACHE = 'stlog-v2'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
)
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const page = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')
  e.respondWith(
    fetch(req, page ? { cache: 'no-store' } : undefined)
      .then((res) => {
        const copy = res.clone()
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {})
        return res
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('./'))),
  )
})
