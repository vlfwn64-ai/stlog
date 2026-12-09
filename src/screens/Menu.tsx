import { AccountSheet, LoginButtons } from './Account'
import type { Provider } from '../cloud'
import { cloudReady, endGuest, isAdmin, providerOf, signIn, signOut, useCloud } from '../cloud'
import { L, getLang, isEn, timesLabel } from '../i18n'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Big3, LiftKey, Unit } from '../logic/program'
import { HYP_DEFAULT, stepOf } from '../logic/program'
import type { Level, ProgramId } from '../logic/programs'
import { levelName, mainSet, programOf } from '../logic/programs'
import { changeUnit, liftsAtPlate, setBody, setMinPlate, setOneRM, setProgram, set531Sup } from '../actions'
import { AddGearSheet, BODY_DEFAULT, BodyPicker, DialSet, GearGrid, PlatePicker, PlateSet } from '../dial'
import { platesOf } from '../plates'
import { OhpRmSheet } from './Ohp'
import { PreviewTag } from './Home'
import type { Body } from '../store'
import { DayChips, FreeStart, LevelTabs, ProgramCards } from './ProgramPicker'
import { GEAR, aligned, allGear, progOf, setState, today, trainDaysOf, useApp } from '../store'
import type { AppState } from '../store'
import { TRAIN_DAYS, weekOf } from '../logic/week'
import type { WeekPlan } from '../logic/week'
import { weekHead } from '../i18n'
import { CARD_ORDER, TH, fmt, gearName } from '../theme'
import { Confirm, SegToggle, Sheet, SummaryRows } from '../ui'
import { PREVIEW } from '../config'
import { downloadCsv } from '../export'
import type { Go } from '../App'

type Pop = null | 'days' | 'plates' | 'rm' | 'ohp' | 'goal' | 'plate' | 'bar' | 'gear' | 'addGear' | 'reset' | 'account' | 'plateAdjust' | 'program' | 'body' | 'login' | 'endGuest' | 'unit'

/** 피드백을 받을 인스타그램 계정 */
const FEEDBACK_IG = 'pharmaco_lifting_stlog'

function Row({ label, value, onClick, color }: { label: string; value: ReactNode; onClick: () => void; color?: string }) {
  return (
    <button onClick={onClick} style={{ width: '100%', minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ fontSize: 15, color: color ?? 'var(--ink)', whiteSpace: 'nowrap', flexShrink: 0 }}>{label}</span>
      <span className="num" style={{ fontSize: 14, color: 'var(--sub)', textAlign: 'right', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {value}
      </span>
    </button>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ background: 'var(--surface)', padding: '8px 20px' }}>
      <h2 style={{ margin: '8px 0 4px', fontSize: 13, fontWeight: 600, color: 'var(--mute)' }}>{title}</h2>
      {children}
    </section>
  )
}

const saveBtn = { height: 56, borderRadius: 14, background: 'var(--ink)', color: 'var(--onInk)', fontSize: 17, fontWeight: 700 } as const

/** embedded: 하단 탭 안에 들어간 설정 (닫기 버튼 없음, 위·아래 여백은 홈 화면이 맡음) */
/** 월요일부터 '월·수·금' */
export const daysText = (days: number[]) => [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => weekHead()[d]).join('·')

/** 주간 계획: 요일마다 종목 칩. 기본은 프로그램 템플릿, 하나라도 바꾸면 내 주간 표 (설정 · 홈의 오늘 할 날 줄) */
export function TrainDaysSheet({ onClose }: { onClose: () => void }) {
  const s = useApp()
  const prog = progOf(s)
  const def = () => weekOf(s.sessions, prog.id, s.dayShift ?? 0, today(), trainDaysOf(s))
  const [plan, setPlan] = useState<WeekPlan>(() => s.settings.weekPlan ?? def())
  const [mine, setMine] = useState(!!s.settings.weekPlan)
  const head = weekHead()
  const toggle = (wd: number, k: LiftKey) => {
    setPlan(plan.map((ls, i) => (i !== wd ? ls : ls.includes(k) ? ls.filter((x) => x !== k) : LIFT_ORDER.filter((x) => x === k || ls.includes(x)))))
    setMine(true)
  }
  return (
    <Sheet onClose={onClose} title={L('주간 계획', 'Weekly plan')}>
      <div role="group" aria-label={L('요일별 종목', 'Lifts by day')} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
          <div key={wd} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 28, fontSize: 15, fontWeight: 700, color: plan[wd].length ? 'var(--ink)' : 'var(--mute)' }}>{head[wd]}</span>
            {LIFT_ORDER.map((k) => {
              const on = plan[wd].includes(k)
              return (
                <button
                  key={k}
                  aria-pressed={on}
                  aria-label={`${head[wd]} ${k === 'O' ? 'OHP' : k}`}
                  onClick={() => toggle(wd, k)}
                  style={{ flex: 1, height: 36, borderRadius: 10, fontSize: 14, fontWeight: 700, background: on ? TH[k].acc : 'var(--fill)', color: on ? TH[k].on : 'var(--faint)' }}
                >
                  {k === 'O' ? 'OHP' : k}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <span style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--mute)', padding: '0 4px' }}>
        {mine
          ? L('내 주간 표: 매주 같은 요일에 같은 종목을 해요. 비워 둔 요일은 모든 종목이 열려 있어요. 무게·세트는 종목마다 프로그램 순서대로 나와요.', 'Your own table: same lifts on the same weekdays. Empty days leave every lift open. Weights and sets follow the program for each lift.')
          : L(`${prog.name()} 순서대로 짠 이번 주예요. 칩을 누르면 내 주간 표로 바뀌어요.`, `This week from the ${prog.name()} order. Tap a chip to make your own table.`)}
      </span>
      <div style={{ display: 'flex', gap: 8 }}>
        {mine && (
          <button
            onClick={() => {
              setPlan(def())
              setMine(false)
            }}
            style={{ width: 130, flexShrink: 0, height: 56, borderRadius: 14, background: 'var(--fill)', fontSize: 15, fontWeight: 700, color: 'var(--ink2)' }}
          >
            {L('기본으로', 'Reset')}
          </button>
        )}
        <button
          onClick={() => {
            setState((x: AppState) => aligned({ ...x, settings: { ...x.settings, weekPlan: mine ? plan : undefined }, weekShift: 0, daySkip: 0 }))
            onClose()
          }}
          style={{ ...saveBtn, flex: 1 }}
        >
          {L('저장', 'Save')}
        </button>
      </div>
    </Sheet>
  )
}
const LIFT_ORDER: LiftKey[] = ['S', 'B', 'D', 'O']

export default function Menu({ go, embedded }: { go: Go; embedded?: boolean }) {
  const s = useApp()
  const st = s.settings
  const u = st.unit
  const [pop, setPop] = useState<Pop>(null)
  /** 묶음 화면 (장비·단위 / 도움말·정보). 안의 시트를 닫으면 여기로 돌아온다 */
  const [hub, setHub] = useState<null | 'gear' | 'help'>(null)
  const [busy, setBusy] = useState<Provider | null>(null)
  const cloud = useCloud()
  // 관리자 계정일 때만 '관리자' 메뉴
  const [admin, setAdmin] = useState(false)
  useEffect(() => {
    if (cloud.session) void isAdmin().then(setAdmin)
  }, [cloud.session])
  const [rm, setRm] = useState<Record<Big3, number>>({ B: s.lifts.B.oneRM, D: s.lifts.D.oneRM, S: s.lifts.S.oneRM })
  const [goal, setGoal] = useState(st.goal)
  const [plate, setPlate] = useState(st.minPlate)
  const [plateList, setPlateList] = useState<number[]>(() => platesOf(st))
  const [bar, setBar] = useState(st.bar)
  const [gear, setGear] = useState(st.gear)
  const [deleting, setDeleting] = useState(false)
  const set = (p: Partial<typeof st>) => setState((x) => ({ ...x, settings: { ...x.settings, ...p } }))
  const open = (p: Pop) => {
    setRm({ B: s.lifts.B.oneRM, D: s.lifts.D.oneRM, S: s.lifts.S.oneRM })
    setGoal(st.goal)
    setPlate(st.minPlate)
    setPlateList(platesOf(st))
    setBar(st.bar)
    setGear(st.gear)
    setDeleting(false)
    setLv(prog.level)
    setPick(prog.id)
    setPickDays(trainDaysOf(s))
    setBodyDraft(bodyOf())
    setPop(p)
  }
  const prog = progOf(s)
  const [lv, setLv] = useState<Level>(prog.level)
  const [pick, setPick] = useState<ProgramId>(prog.id)
  const [pickDays, setPickDays] = useState<number[]>(() => trainDaysOf(s))
  const bodyOf = (): Body => st.body ?? { sex: 'm', height: BODY_DEFAULT.m.height, weight: u === 'kg' ? BODY_DEFAULT.m.kg : Math.round(BODY_DEFAULT.m.kg * 2.2046) }
  const [body, setBodyDraft] = useState<Body>(bodyOf)
  /** 새 원판 단위로 바꿀 때 달라지는 처방 무게 [종목, 대표 무게 전→후, 백오프 전→후] */
  const plateChanges = (mp: number) => {
    const sp = stepOf(mp)
    const cur = stepOf(st.minPlate)
    const nl = liftsAtPlate(s, mp)
    return CARD_ORDER.map((k) => {
      const a = mainSet(prog, k, s.lifts[k], cur)
      const b = mainSet(prog, k, nl[k], sp)
      return { k, top: [a?.weight ?? s.lifts[k].top, b?.weight ?? nl[k].top], bo: [s.lifts[k].backoff, nl[k].backoff] }
    }).filter((c) => c.top[0] !== c.top[1] || (prog.id === 'stlog' && c.bo[0] !== c.bo[1]))
  }
  const trio = (o: Record<Big3, number>) => `${CARD_ORDER.map((k) => fmt(o[k])).join(' · ')} ${u} ›`

  return (
    <div className={embedded ? undefined : 'screen'} style={{ background: 'var(--page2)', paddingTop: 0, ...(embedded ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } : {}) }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: embedded ? '14px 12px 10px 20px' : 'calc(var(--safe-top) + 16px) 12px 8px 20px', background: 'var(--surface)' }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, lineHeight: '44px', display: 'flex', alignItems: 'center', gap: 8 }}>
          {L('설정', 'Settings')}
          {PREVIEW && <PreviewTag />}
        </h1>
        {!embedded && (
          <button aria-label={L('닫기', 'Close')} onClick={() => go({ name: 'home' })} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#191F28" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </header>
      <main className="scroll" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: embedded ? '8px 0 16px' : '8px 0 var(--safe-bot)' }}>
        <Section title={L('내 훈련', 'Training')}>
          <Row label={L('프로그램', 'Program')} value={`${prog.id === 'free' ? prog.name() : `${levelName(prog.level)} · ${prog.name()}`} ›`} onClick={() => open('program')} />
          <Row label={L('주간 계획', 'Weekly plan')} value={`${st.weekPlan ? L('내 표', 'Custom') + ' · ' + daysText(st.weekPlan.flatMap((ls, i) => (ls.length ? [i] : []))) : daysText(trainDaysOf(s))} ›`} onClick={() => open('days')} />
          {prog.id === '531' && (
            <div style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ fontSize: 15 }}>{L('보조 세트', 'Supplemental')}</span>
              <SegToggle options={['FSL', 'BBB', L('없음', 'None')]} value={{ fsl: 'FSL', bbb: 'BBB', none: L('없음', 'None') }[s.lifts.S.sup ?? 'fsl']} onChange={(v) => set531Sup(v === 'FSL' ? 'fsl' : v === 'BBB' ? 'bbb' : 'none')} minWidth={52} height={38} />
            </div>
          )}
          {prog.id === 'stlog' && (
            <div style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ fontSize: 15 }}>{L('근비대 블록', 'Hypertrophy block')}</span>
              <SegToggle options={['3', '4', '5', '6', '8']} value={String(st.hypSessions ?? HYP_DEFAULT)} onChange={(v) => set({ hypSessions: +v })} minWidth={40} height={38} />
            </div>
          )}
        </Section>
        <Section title={L('내 기록', 'My records')}>
          <Row label={L('1RM 설정', '1RM')} value={trio({ B: s.lifts.B.oneRM, D: s.lifts.D.oneRM, S: s.lifts.S.oneRM })} onClick={() => open('rm')} />
          <Row label={L('OHP 1RM', 'OHP 1RM')} value={`${fmt(s.lifts.O.oneRM)} ${u} ›`} onClick={() => open('ohp')} />
          <Row label={L('목표 중량', 'Goals')} value={trio(st.goal)} onClick={() => open('goal')} />
          <Row label={L('내 정보', 'About me')} value={st.body ? `${st.body.height}cm · ${fmt(st.body.weight)}${u} ›` : `${L('입력', 'Add')} ›`} onClick={() => open('body')} />
        </Section>
        <Section title={L('장비', 'Equipment')}>
          <Row label={L('장비·단위', 'Gear & units')} value={`${u} · ${L('원판', 'plate')} ${st.minPlate} · ${L('바', 'bar')} ${fmt(st.bar)}${u} ›`} onClick={() => setHub('gear')} />
        </Section>
        <Section title={L('앱', 'App')}>
          <div style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ fontSize: 15 }}>{L('테마', 'Theme')}</span>
            <SegToggle
              options={[L('라이트', 'Light'), L('다크', 'Dark'), L('시스템', 'System')]}
              value={{ light: L('라이트', 'Light'), dark: L('다크', 'Dark'), system: L('시스템', 'System') }[st.theme ?? 'system']}
              onChange={(v) => set({ theme: v === L('라이트', 'Light') ? 'light' : v === L('다크', 'Dark') ? 'dark' : 'system', themeChosen: true })}
              minWidth={52}
              height={38}
            />
          </div>
          <div style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 15 }}>{L('언어', 'Language')}</span>
            <SegToggle options={['한국어', 'English']} value={getLang() === 'en' ? 'English' : '한국어'} onChange={(v) => set({ lang: v === 'English' ? 'en' : 'ko' })} minWidth={52} height={38} />
          </div>
          <div style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ fontSize: 15, whiteSpace: 'nowrap' }}>{L('쉬는 시간 알림음', 'Rest timer sound')}</span>
            <SegToggle options={[L('켬', 'On'), L('끔', 'Off')]} value={st.sound === false ? L('끔', 'Off') : L('켬', 'On')} onChange={(v) => set({ sound: v === L('켬', 'On') })} minWidth={52} height={38} />
          </div>
        </Section>
        {/* 아직 다듬는 중인 기능: 켜 두어도 처방은 안 바뀌고, 언제든 끌 수 있다 */}
        <Section title={L('실험실', 'Labs')}>
          <div style={{ minHeight: 48, padding: '6px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
                {L('주 1회 종목 볼륨 세트', 'Extra weekly session as volume')}
                <span style={{ height: 20, padding: '0 6px', borderRadius: 6, background: 'var(--fill)', color: 'var(--sub)', fontSize: 11, fontWeight: 700, lineHeight: '20px' }}>{L('베타', 'Beta')}</span>
              </span>
              <span style={{ fontSize: 12, color: 'var(--mute)' }}>{L('그 주에 한 번 더 하면 백오프만, 처방은 그대로', 'Same week again: back-offs only, program unchanged')}</span>
            </span>
            <SegToggle options={[L('켬', 'On'), L('끔', 'Off')]} value={st.volWeek ? L('켬', 'On') : L('끔', 'Off')} onChange={(v) => set({ volWeek: v === L('켬', 'On') })} minWidth={52} height={38} />
          </div>
          <div style={{ minHeight: 48, padding: '6px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
                {L('노기어 토글', 'No-gear toggle')}
                <span style={{ height: 20, padding: '0 6px', borderRadius: 6, background: 'var(--fill)', color: 'var(--sub)', fontSize: 11, fontWeight: 700, lineHeight: '20px' }}>{L('베타', 'Beta')}</span>
              </span>
              <span style={{ fontSize: 12, color: 'var(--mute)' }}>{L('훈련 시작 창에서 노기어 95%로 바꿔요. 기록은 PR·1RM·처방에 안 들어가요', 'Start sheet gets a 95% no-gear switch; not counted in PR, 1RM or progression')}</span>
            </span>
            <SegToggle options={[L('켬', 'On'), L('끔', 'Off')]} value={st.labNoGear ? L('켬', 'On') : L('끔', 'Off')} onChange={(v) => set({ labNoGear: v === L('켬', 'On') })} minWidth={52} height={38} />
          </div>
          <div style={{ minHeight: 48, padding: '6px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <span style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
                {L('친구 탭', 'Friends tab')}
                <span style={{ height: 20, padding: '0 6px', borderRadius: 6, background: 'var(--fill)', color: 'var(--sub)', fontSize: 11, fontWeight: 700, lineHeight: '20px' }}>{L('베타', 'Beta')}</span>
              </span>
              <span style={{ fontSize: 12, color: 'var(--mute)' }}>{L('끄면 아래 탭에서 숨겨요', 'Off hides it from the bottom tabs')}</span>
            </span>
            <SegToggle options={[L('켬', 'On'), L('끔', 'Off')]} value={st.friendsOff ? L('끔', 'Off') : L('켬', 'On')} onChange={(v) => set({ friendsOff: v === L('끔', 'Off') })} minWidth={52} height={38} />
          </div>
        </Section>
        <Section title={L('도움', 'Help')}>
          <Row label={L('도움말·정보', 'Help & info')} value="›" onClick={() => setHub('help')} />
        </Section>
        <Section title={L('데이터·계정', 'Data & account')}>
          <Row label={L('기록 내보내기', 'Export log')} value="CSV ›" onClick={() => downloadCsv(s)} />
          {cloudReady && cloud.session && (
            <Row label={L('계정', 'Account')} value={`${providerOf(cloud.session) === 'kakao' ? L('카카오로 로그인됨', 'Signed in with Kakao') : L('Google로 로그인됨', 'Signed in with Google')} ›`} onClick={() => setPop('account')} />
          )}
          {cloudReady && cloud.session && <Row label={L('로그아웃', 'Sign out')} value="›" onClick={() => setPop('reset')} color="#D92B3A" />}
          {cloudReady && !cloud.session && cloud.guest && (
            <>
              <Row label={L('계정', 'Account')} value={`${L('게스트 · 로그인하기', 'Guest · Sign in')} ›`} onClick={() => setPop('login')} />
              <Row label={L('게스트 끝내기', 'Leave guest mode')} value="›" onClick={() => setPop('endGuest')} color="#D92B3A" />
            </>
          )}
          {admin && <Row label={L('관리자', 'Admin')} value={`${L('사용자 기록', 'User data')} ›`} onClick={() => go({ name: 'admin' })} />}
        </Section>
        <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--faint)', padding: '4px 0' }}>ST LOG v0.6{PREVIEW ? L(' · 미리보기 (서버에 저장 안 됨)', ' · Preview (not saved to server)') : ''}</div>
      </main>

      {pop === 'rm' && (
        <Sheet onClose={() => setPop(null)} title={L('1RM 설정', '1RM')} gap={20}>
          <DialSet vals={rm} unit={u} step={stepOf(st.minPlate)} onChange={setRm} />
          <button
            style={saveBtn}
            onClick={() => {
              CARD_ORDER.forEach((k) => rm[k] !== s.lifts[k].oneRM && setOneRM(k, rm[k]))
              setPop(null)
            }}
          >
            {L('저장', 'Save')}
          </button>
        </Sheet>
      )}
      {pop === 'ohp' && <OhpRmSheet onClose={() => setPop(null)} />}
      {pop === 'goal' && (
        <Sheet onClose={() => setPop(null)} title={L('목표 중량', 'Goals')} gap={20}>
          <DialSet vals={goal} unit={u} step={stepOf(st.minPlate)} onChange={setGoal} />
          <button
            style={saveBtn}
            onClick={() => {
              set({ goal })
              setPop(null)
            }}
          >
            {L('저장', 'Save')}
          </button>
        </Sheet>
      )}
      {pop === 'plate' && (
        <Sheet onClose={() => setPop(null)} title={L('원판 최소 단위', 'Smallest plate')} gap={20}>
          <PlatePicker value={plate} unit={u} onChange={setPlate} />
          <div style={{ background: 'var(--fill2)', borderRadius: 14, padding: 16, fontSize: 15, fontWeight: 700 }}>
            {L(`한 번에 ${plate * 2}${u}씩 올려요`, `Weights go up by ${plate * 2}${u}`)}
          </div>
          <button
            style={saveBtn}
            onClick={() => {
              if (plate === st.minPlate) return setPop(null)
              // 지금 처방 무게가 새 단위로 안 맞으면 맞출지 묻는다
              if (plateChanges(plate).length) return setPop('plateAdjust')
              setMinPlate(plate, false)
              setPop(null)
            }}
          >
            {L('저장', 'Save')}
          </button>
        </Sheet>
      )}
      {pop === 'plates' && (
        <Sheet onClose={() => setPop(null)} title={L('헬스장에 있는 원판', 'Plates at your gym')} gap={20}>
          <PlateSet value={plateList} unit={u} min={st.minPlate} onChange={setPlateList} />
          <button
            style={saveBtn}
            onClick={() => {
              setState((x) => ({ ...x, settings: { ...x.settings, plates: [...plateList].sort((a, b) => b - a) } }))
              setPop(null)
            }}
          >
            {L('저장', 'Save')}
          </button>
        </Sheet>
      )}
      {pop === 'bar' && (
        <Sheet onClose={() => setPop(null)} title={L('바 무게', 'Bar weight')} gap={20}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, paddingTop: 12 }}>
            {[-5, 5].map((d, i) => (
              <button
                key={d}
                aria-label={d < 0 ? L('바 무게 줄이기', 'Lighter bar') : L('바 무게 늘리기', 'Heavier bar')}
                onClick={() => setBar(Math.max(0, bar + d))}
                style={{ order: i ? 2 : 0, width: 56, height: 56, borderRadius: 28, border: '1.5px solid var(--line2)', background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#191F28" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d={d < 0 ? 'M5 12h14' : 'M12 5v14M5 12h14'} />
                </svg>
              </button>
            ))}
            <div style={{ order: 1, width: 150, height: 96, borderRadius: 18, border: '2px solid var(--ink)', display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 4 }}>
              <span className="num" style={{ fontSize: 44, fontWeight: 700, lineHeight: '92px' }}>
                {fmt(bar)}
              </span>
              <span style={{ fontSize: 17, fontWeight: 600, color: 'var(--sub)' }}>{u}</span>
            </div>
          </div>
          <button
            style={saveBtn}
            onClick={() => {
              set({ bar })
              setPop(null)
            }}
          >
            {L('저장', 'Save')}
          </button>
        </Sheet>
      )}
      {pop === 'gear' && (
        <Sheet onClose={() => setPop(null)} gap={20}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>{L('장비 설정', 'Gear')}</h2>
            <button onClick={() => setDeleting(!deleting)} style={{ height: 36, padding: '0 12px', borderRadius: 10, background: 'var(--fill)', fontSize: 14, fontWeight: 700, color: deleting ? 'var(--ink)' : '#D92B3A' }}>
              {deleting ? L('완료', 'Done') : L('삭제', 'Delete')}
            </button>
          </div>
          <GearGrid
            all={allGear(st)}
            sel={gear}
            deleting={deleting}
            onToggle={(g) => setGear(gear.includes(g) ? gear.filter((x) => x !== g) : [...gear, g])}
            onAdd={() => setPop('addGear')}
            onDelete={(g) => {
              setGear(gear.filter((x) => x !== g))
              set({
                gear: st.gear.filter((x) => x !== g),
                customGear: st.customGear.filter((x) => x !== g),
                removedGear: GEAR.includes(g) ? [...(st.removedGear ?? []), g] : st.removedGear,
              })
            }}
          />
          {!deleting && (
            <button
              style={saveBtn}
              onClick={() => {
                set({ gear })
                setPop(null)
              }}
            >
              {L('저장', 'Save')}
            </button>
          )}
        </Sheet>
      )}
      {pop === 'addGear' && (
        <AddGearSheet
          onClose={() => setPop('gear')}
          onAdd={(n) => {
            if (GEAR.includes(n)) set({ removedGear: (st.removedGear ?? []).filter((x) => x !== n) })
            else if (!st.customGear.includes(n)) set({ customGear: [...st.customGear, n] })
            if (!gear.includes(n)) setGear([...gear, n])
            setPop('gear')
          }}
        />
      )}
      {pop === 'account' && cloud.session && <AccountSheet onClose={() => setPop(null)} />}
      {pop === 'login' && (
        <Sheet onClose={() => setPop(null)} eyebrow={L('게스트', 'Guest')} title={L('로그인하고 기록 지키기', 'Sign in to keep your log')}>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--sub)', padding: '0 4px', marginTop: -4 }}>
            {L('지금은 기록이 이 기기에만 있어요. 로그인하면 지금까지 기록이 그대로 계정에 올라가고, 다른 기기에서도 볼 수 있어요.', 'Right now your log lives only on this device. Sign in and everything so far moves to your account, so you can see it on other devices too.')}
          </p>
          <LoginButtons busy={busy} inSheet onPick={(p) => {
            setBusy(p)
            void signIn(p).catch(() => setBusy(null))
          }} />
        </Sheet>
      )}
      {pop === 'unit' && (
        // 바꿀 때마다 반올림해서, 되돌려도 원래 무게로 돌아오지 않는다
        <Confirm
          eyebrow={L('설정 · 단위', 'Settings · Units')}
          title={u === 'kg' ? L('모든 무게를 lb로 바꿀까요?', 'Convert every weight to lb?') : L('모든 무게를 kg으로 바꿀까요?', 'Convert every weight to kg?')}
          desc={L('1RM은 5 단위로 맞추고 최소 원판은 2.5로 바뀌어요. 다시 바꿔도 원래 값으로 돌아오지 않아요.', '1RMs round to 5 and the smallest plate resets to 2.5. Switching back won’t restore the old values.')}
          rows={[[L('지금 1RM', 'Current 1RMs'), CARD_ORDER.map((k) => fmt(s.lifts[k].oneRM)).join(' · ') + ` ${u}`]]}
          cta={L('바꾸기', 'Convert')}
          onCancel={() => setPop(null)}
          onOk={() => {
            setPop(null)
            changeUnit(u === 'kg' ? 'lb' : 'kg')
          }}
        />
      )}
      {pop === 'endGuest' && (
        <Confirm
          eyebrow={L('게스트', 'Guest')}
          title={L('게스트를 끝낼까요?', 'Leave guest mode?')}
          desc={L('이 기기에만 있던 기록이 모두 지워지고, 되돌릴 수 없어요. 기록을 남기려면 먼저 로그인해 주세요.', 'Everything stored only on this device will be erased and can’t be undone. Sign in first to keep it.')}
          rows={[
            [L('훈련 기록', 'Workouts'), timesLabel(s.sessions.length)],
            [L('1RM 테스트', '1RM tests'), timesLabel(s.tests.length)],
          ]}
          cta={L('지우고 끝내기', 'Erase and leave')}
          onCancel={() => setPop(null)}
          onOk={() => {
            setPop(null)
            endGuest()
          }}
        />
      )}
      {pop === 'plateAdjust' && (
        <Sheet onClose={() => setPop('plate')} eyebrow={L('원판 최소 단위', 'Smallest plate')} title={L('프로그램 무게도 바꿀까요?', 'Update program weights too?')}>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--sub)', padding: '0 4px', marginTop: -4 }}>
            {L(`지금 처방 중 ${plate}${u} 원판으로 못 맞추는 무게가 있어요. 바꾸면 가까운 아래 무게로 맞춰요.`, `Some of your current weights can’t be loaded with ${plate}${u} plates. Updating rounds them down to the nearest weight you can load.`)}
          </p>
          <SummaryRows
            rows={plateChanges(plate).flatMap((c) => {
              const r: [string, string][] = []
              const name = TH[c.k].name
              if (c.top[0] !== c.top[1]) r.push([`${name} ${prog.id === 'stlog' ? L('탑세트', 'top set') : L('본세트', 'main set')}`, `${fmt(c.top[0])} → ${fmt(c.top[1])}${u}`])
              if (prog.id === 'stlog' && c.bo[0] !== c.bo[1]) r.push([`${name} ${L('백오프', 'back-off')}`, `${fmt(c.bo[0])} → ${fmt(c.bo[1])}${u}`])
              return r
            })}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => {
                setMinPlate(plate, false)
                setPop(null)
              }}
              style={{ width: 110, flexShrink: 0, height: 56, borderRadius: 14, background: 'var(--fill)', fontSize: 15, fontWeight: 700, color: 'var(--ink2)' }}
            >
              {L('그대로', 'Keep')}
            </button>
            <button
              onClick={() => {
                setMinPlate(plate, true)
                setPop(null)
              }}
              style={{ ...saveBtn, flex: 1 }}
            >
              {L('무게 바꾸기', 'Update weights')}
            </button>
          </div>
        </Sheet>
      )}
      {hub === 'gear' && !pop && (
        <Sheet onClose={() => setHub(null)} title={L('장비·단위', 'Gear & units')}>
          <div style={{ background: 'var(--fill2)', borderRadius: 16, padding: '6px 16px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ fontSize: 15 }}>{L('단위', 'Units')}</span>
            <SegToggle options={['kg', 'lb'] as Unit[]} value={u} onChange={(v) => v !== u && setPop('unit')} minWidth={52} height={38} />
          </div>
          <Row label={L('원판 최소 단위', 'Smallest plate')} value={`${st.minPlate} ${u} ›`} onClick={() => open('plate')} />
          <Row label={L('있는 원판', 'Plates at gym')} value={`${platesOf(st).join(' · ')} ›`} onClick={() => open('plates')} />
          <Row label={L('바 무게', 'Bar weight')} value={`${fmt(st.bar)} ${u} ›`} onClick={() => open('bar')} />
          <Row label={L('장비 설정', 'Gear')} value={`${st.gear.length ? st.gear.map(gearName).join(' · ') : L('없음', 'None')} ›`} onClick={() => open('gear')} />
          </div>
        </Sheet>
      )}
      {hub === 'help' && !pop && (
        <Sheet onClose={() => setHub(null)} title={L('도움말·정보', 'Help & info')}>
          <div style={{ background: 'var(--fill2)', borderRadius: 16, padding: '6px 16px', display: 'flex', flexDirection: 'column' }}>
          <Row label={L('사용법 보기', 'How to use')} value="›" onClick={() => {
            setHub(null)
            go({ name: 'tutorial', back: 'menu' })
          }} />
          <Row label={L('제작자에게 피드백', 'Send feedback')} value={`@${FEEDBACK_IG} ›`} onClick={() => window.open(`https://ig.me/m/${FEEDBACK_IG}`, '_blank')} />
          <Row label={L('개인정보처리방침', 'Privacy policy')} value="›" onClick={() => window.open(`${import.meta.env.BASE_URL}privacy.html${isEn() ? '#en' : ''}`, '_blank')} />
          </div>
        </Sheet>
      )}
      {pop === 'days' && <TrainDaysSheet onClose={() => setPop(null)} />}
      {pop === 'program' && (
        <Sheet onClose={() => setPop(null)} title={L('프로그램', 'Program')}>
          <LevelTabs value={lv} onChange={setLv} />
          <ProgramCards
            level={lv}
            value={pick}
            current={prog.id}
            compact
            onChange={(id) => {
              setPick(id)
              setPickDays(TRAIN_DAYS[id])
            }}
          />
          <FreeStart
            disabled={prog.id === 'free' || !!s.active}
            onClick={() => {
              setProgram('free')
              setPop(null)
            }}
          />
          {pick !== prog.id && !s.active && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 700, padding: '0 4px' }}>{L('훈련 요일', 'Training days')}</span>
              <DayChips value={pickDays} onChange={setPickDays} />
            </div>
          )}
          {/* 설명은 카드의 '자세히'에서. 여기는 꼭 알아야 할 한 줄만 */}
          {s.active ? (
            <span style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--sub)', padding: '0 4px' }}>{L('기록 중인 훈련이 있어요. 기록을 끝내거나 취소한 뒤에 바꿀 수 있어요.', 'A workout is in progress. Finish or discard it first.')}</span>
          ) : (
            pick !== prog.id && (
              <span style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--mute)', padding: '0 4px' }}>
                {L('바꾸면 세 종목 모두 새 사이클로 시작해요. 지금 사이클 기록은 이전 사이클에 남아요.', 'Switching starts a new cycle for all three lifts. Your current cycle stays in Past cycles.')}
              </span>
            )
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setPop(null)} style={{ width: 110, flexShrink: 0, height: 56, borderRadius: 14, background: 'var(--fill)', fontSize: 15, fontWeight: 700, color: 'var(--ink2)' }}>
              {L('취소', 'Cancel')}
            </button>
            <button
              disabled={pick === prog.id || !!s.active}
              onClick={() => {
                setProgram(pick, pickDays.join() === TRAIN_DAYS[pick].join() ? undefined : pickDays)
                setPop(null)
              }}
              style={{ ...saveBtn, flex: 1, ...(pick === prog.id || s.active ? { background: 'var(--line)', color: 'var(--faint)' } : {}) }}
            >
              {pick === prog.id || s.active ? L('바꾸기', 'Switch') : L(`${programOf(pick).name()} 시작`, `Start ${programOf(pick).name()}`)}
            </button>
          </div>
        </Sheet>
      )}
      {pop === 'body' && (
        <Sheet onClose={() => setPop(null)} title={L('내 정보', 'About me')} gap={20}>
          <BodyPicker value={body} unit={u} onChange={setBodyDraft} />
          <button
            style={saveBtn}
            onClick={() => {
              setBody(body)
              setPop(null)
            }}
          >
            {L('저장', 'Save')}
          </button>
        </Sheet>
      )}
      {pop === 'reset' && (
        <Confirm
          eyebrow={L('계정', 'Account')}
          title={L('로그아웃할까요?', 'Sign out?')}
          rows={[
            [L('로그인', 'Signed in with'), providerOf(cloud.session) === 'kakao' ? L('카카오', 'Kakao') : 'Google'],
            [L('기록', 'Your log'), L(`${timesLabel(s.sessions.length)} · 계정에 저장됨`, `${timesLabel(s.sessions.length)} · saved to your account`)],
          ]}
          cta={L('로그아웃', 'Sign out')}
          onCancel={() => setPop(null)}
          onOk={() => {
            setPop(null)
            void signOut()
          }}
        />
      )}
    </div>
  )
}
