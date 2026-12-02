import { ChoiceSheet, LoginScreen, Splash } from './screens/Account'
import { cloudReady, startCloud, useCloud } from './cloud'
import { deviceLang, setLang } from './i18n'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { Big3, LiftKey } from './logic/program'
import { hasOhp, useApp } from './store'
import { TH, setDark } from './theme'
import Home from './screens/Home'
import { TierUp, TierView, liftTier, overallTier } from './screens/Tier'
import Lift from './screens/Lift'
import { OhpFree } from './screens/Ohp'
import Onboarding from './screens/Onboarding'
import Result from './screens/Result'
import Test from './screens/Test'
import Tutorial from './screens/Tutorial'
import { FriendCompare } from './screens/Friends'
import { clearFriends, startFriends } from './friends'
import Workout from './screens/Workout'
import Admin from './screens/Admin'
import Notices from './screens/Notices'
import { EtcLift, EtcLobby } from './screens/Etc'
import { GroupEdit } from './screens/Group'
import type { EtcItem } from './store'

export type Tab = 'friends' | 'grow' | 'home' | 'rec' | 'menu'

export type Route =
  | { name: 'home'; tab?: Tab }
  | { name: 'tierup'; lift: Big3; prevRM: number; newRM: number; fromLift?: number; fromAll?: number; then?: 'etc' }
  | { name: 'tierview'; lift?: Big3; intro?: boolean }
  | { name: 'add'; date: string; lift: LiftKey; back: Route }
  | { name: 'menu' }
  | { name: 'admin' }
  | { name: 'tutorial'; back?: 'menu' }
  | { name: 'lift'; lift: LiftKey; from?: 'home' | 'left' | 'right' }
  | { name: 'workout'; lift?: LiftKey }
  | { name: 'result'; id: string }
  | { name: 'test'; lift: LiftKey }
  | { name: 'edit'; id: string; back: Route }
  | { name: 'etc'; from?: 'home' | 'left' | 'right' }
  | { name: 'etcLobby'; pick?: boolean; ask?: 'end' }
  | { name: 'etcWorkout' }
  | { name: 'etcLog'; id: string; back?: Route; pick?: boolean }
  | { name: 'group'; id: string; back: Route }
  | { name: 'notices' }
  | { name: 'friend'; id: string }
  | { name: 'etcEdit'; id: string; i: number; ex?: EtcItem['ex']; back: Route }

export type Go = (r: Route) => void

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)')
const useSystemDark = () =>
  useSyncExternalStore(
    (cb) => {
      darkQuery.addEventListener('change', cb)
      return () => darkQuery.removeEventListener('change', cb)
    },
    () => darkQuery.matches,
  )

/** 상태줄(다이나믹 아일랜드 영역) 색 */
function setStatusColor(color: string) {
  let m = document.querySelector('meta[name="theme-color"]')
  if (!m) {
    m = document.createElement('meta')
    m.setAttribute('name', 'theme-color')
    document.head.appendChild(m)
  }
  m.setAttribute('content', color)
  document.documentElement.style.background = color
}

export default function App() {
  const s = useApp()
  const cloud = useCloud()
  const sysDark = useSystemDark()
  const [route, setRoute] = useState<Route>({ name: 'home' })
  const go: Go = useCallback((r) => setRoute(r), [])

  // 언어는 테마보다 먼저 (종목 이름이 언어를 따른다)
  setLang(s.settings.lang ?? deviceLang())
  const pref = s.settings.theme ?? 'system'
  const dark = pref === 'dark' || (pref === 'system' && sysDark)
  // 렌더 전에 종목 색 표를 맞춘다
  setDark(dark)

  useEffect(() => {
    startCloud()
    startFriends()
  }, [])
  // 로그아웃하면 친구 캐시도 지운다
  const uid = cloud.session?.user.id
  useEffect(() => {
    if (cloud.checked && !uid) clearFriends()
  }, [cloud.checked, uid])

  // 앱을 열면 로고와 부제를 잠깐 보여준다
  const [intro, setIntro] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setIntro(false), 1500)
    return () => clearTimeout(t)
  }, [])

  // 로그아웃하면 다음 로그인은 홈에서 시작
  const signedIn = !!cloud.session || cloud.guest
  const [wasIn, setWasIn] = useState(signedIn)
  if (wasIn !== signedIn) {
    setWasIn(signedIn)
    if (!signedIn) setRoute({ name: 'home' })
  }

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }, [dark])

  const tierUpColor =
    route.name === 'tierup' ? (route.fromLift !== undefined ? liftTier(s, route.lift) : overallTier(s))?.tier.deep : route.name === 'tierview' ? (route.lift ? liftTier(s, route.lift) : overallTier(s))?.tier.deep : undefined
  useEffect(() => {
    const base = dark ? '#17171C' : '#FFFFFF'
    if (s.onboarded && route.name === 'test') setStatusColor(TH[route.lift].testBg)
    else if (s.onboarded && route.name === 'tierup') setStatusColor(tierUpColor ?? base)
    else setStatusColor(base)
  }, [route, dark, s.onboarded, tierUpColor])

  let view
  // 로그인부터: 저장된 로그인 확인 → 로그인 화면 → 기록 불러오기 → 온보딩(새 사용자) → 홈
  const syncing = cloudReady && (!cloud.checked || (!!cloud.session && !cloud.ready))
  if (intro || syncing) view = <Splash loading={!intro && syncing} />
  else if (cloudReady && !cloud.session && !cloud.guest) view = <LoginScreen />
  else if (!s.onboarded) view = <Onboarding onDone={() => go({ name: 'tutorial' })} />
  // 설정은 하단 탭 맨 오른쪽 (예전 'menu' 화면으로 오면 그 탭으로)
  else if (route.name === 'menu') view = <Home go={go} tab="menu" />
  else if (route.name === 'admin') view = <Admin go={go} />
  else if (route.name === 'notices') view = <Notices go={go} />
  else if (route.name === 'friend') view = <FriendCompare key={route.id} id={route.id} go={go} />
  else if (route.name === 'tutorial') view = <Tutorial onDone={() => go({ name: route.back ?? 'home' })} />
  // 프로그램이 OHP를 처방하지 않으면 OHP는 자유 기록 + 1RM 추이 화면
  // 종목 화면은 홈 위에 펼친 카드로 (목업 ExpandPlay). 홈은 그대로 붙어 있어서 카드가 칸에서 커지고 줄어든다
  else if (route.name === 'lift' || route.name === 'etc') {
    const k = route.name === 'etc' ? 'E' : route.lift
    const slide = route.from === 'left' || route.from === 'right' ? route.from : undefined
    view = (
      <Home
        go={go}
        tab="home"
        card={{
          k,
          // 프로그램이 OHP를 처방하지 않으면 OHP는 자유 기록 + 1RM 추이 화면
          render: (g) => (k === 'E' ? <EtcLift go={g} slide={slide} /> : k === 'O' && !hasOhp(s) ? <OhpFree go={g} slide={slide} /> : <Lift key={k} lift={k} go={g} slide={slide} />),
        }}
      />
    )
  }
  else if (route.name === 'workout') view = <Workout go={go} />
  else if (route.name === 'edit') view = <Workout key={route.id} go={go} editId={route.id} back={route.back} />
  else if (route.name === 'add') view = <Workout key={`add-${route.date}-${route.lift}`} go={go} add={{ date: route.date, lift: route.lift }} back={route.back} />
  else if (route.name === 'etcLobby') view = <EtcLobby key={`lobby-${route.pick ? 'p' : ''}${route.ask ?? ''}`} go={go} pick={route.pick} ask={route.ask} />
  else if (route.name === 'etcLog') view = <EtcLobby key={route.id} go={go} logId={route.id} back={route.back} pick={route.pick} />
  else if (route.name === 'group') view = <GroupEdit key={route.id} id={route.id} go={go} back={route.back} />
  else if (route.name === 'etcWorkout') view = <Workout key={`etc-${s.etcActive?.open ?? ''}`} go={go} etc="active" />
  else if (route.name === 'etcEdit') view = <Workout key={`etc-${route.id}-${route.i}`} go={go} etc={{ id: route.id, i: route.i, ex: route.ex }} back={route.back} />
  else if (route.name === 'result') view = <Result id={route.id} go={go} />
  else if (route.name === 'test') view = <Test lift={route.lift} go={go} />
  // 티어 화면도 홈 위 카드로 (하단 탭 그대로, 아래로 내려 닫기)
  else if (route.name === 'tierview') view = <Home go={go} card={{ k: 'T', color: tierUpColor, render: (g) => <TierView key={route.lift ?? 'all'} lift={route.lift} intro={route.intro} go={g} /> }} />
  else if (route.name === 'tierup') view = <TierUp lift={route.lift} prevRM={route.prevRM} newRM={route.newRM} fromLift={route.fromLift} fromAll={route.fromAll} then={route.then} go={go} />
  else view = <Home go={go} tab={route.name === 'home' ? route.tab : undefined} />

  return (
    <div className="app">
      {view}
      <ChoiceSheet />
    </div>
  )
}
