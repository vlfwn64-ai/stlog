// 프로그램 자세히 보기 내용. {B} {D} {S} {O}는 화면에서 종목 이름(종목 색)으로 바뀐다.
// 숫자는 programs.ts의 실제 계산과 같게 유지할 것.
import type { ProgramId } from './programs'

type T = [ko: string, en: string]
export interface ProgramInfo {
  /** 간단한 설명 (두세 문장) */
  short: T
  /** 이런 사람에게 */
  who: T
  sections: { title: T; items: T[] }[]
}

const COMMON: T[] = [
  ['S = 최소 원판 × 2 (원판 1.25kg이면 2.5kg). 모든 무게는 S 단위로 내림해요.', 'S = smallest plate × 2 (2.5 kg with 1.25 kg plates). Every weight is rounded down to S.'],
  ['웜업은 앱이 자동으로 짜요. 디로드 버튼은 어느 프로그램이든 오늘 1RM의 65%로 가볍게 해요.', 'Warm-ups are generated for you. The Deload button always means 65% of 1RM for the day.'],
]

export const PROGRAM_INFO: Record<ProgramId, ProgramInfo> = {
  ss: {
    short: ['가장 단순한 초보 프로그램. 적은 세트(3×5)로 매 훈련 무게를 올려요.', 'The simplest beginner program: few sets (3×5) and more weight every session.'],
    who: ['3대를 시작한 지 얼마 안 됐고, 매번 무게가 오르는 사람', 'New lifters who can still add weight every session'],
    sections: [
      {
        title: ['종목별 처방', 'Per lift'],
        items: [
          ['{S} 3×5 · 거의 매 훈련 (주 3회)', '{S} 3×5 · nearly every session (3×/week)'],
          ['{B} 3×5 · {O}와 번갈아 (주 1.5회)', '{B} 3×5 · alternates with {O} (1.5×/week)'],
          ['{O} 3×5 · {B}와 번갈아 (주 1.5회)', '{O} 3×5 · alternates with {B} (1.5×/week)'],
          ['{D} 1×5 · 한 세트만 (주 1.5회)', '{D} 1×5 · a single set (1.5×/week)'],
        ],
      },
      {
        title: ['시작 무게', 'Starting weight'],
        items: [['1RM의 75%. 처음엔 가볍게 느껴져도 금방 무거워져요.', '75% of 1RM. Feels light at first; it catches up fast.']],
      },
      {
        title: ['증량', 'Progression'],
        items: [
          ['정한 횟수를 다 하면 다음 훈련 {S}·{B}·{O} +S, {D} +2S', 'Make every rep and next time {S}·{B}·{O} go up S, {D} goes up 2S'],
          ['같은 무게에서 3번 연속 실패하면 10% 내려서 다시 올라가요.', 'Miss the same weight 3 sessions in a row and it drops 10%, then climbs again.'],
          ['마지막 세트에만 RPE를 물어요 (추정 1RM용, 무게 계산엔 안 씀).', 'Only the last set asks RPE (for est. 1RM, not for the weights).'],
        ],
      },
      {
        title: ['원래 프로그램과 다른 점', 'Versus the original'],
        items: [
          ['파워클린 5×3은 OHP 날 훈련 뒤 "이어서 자유 훈련하기"에 자동으로 들어가요 (처음 데드 1RM의 40%, 다 하면 +S).', 'Power cleans 5×3 are added after OHP days under “Continue with free training” (start at 40% of deadlift 1RM, +S when made).'],
          ['원래는 첫 무게를 바 속도로 정해요. 앱은 1RM 비율로 시작해요.', 'The original picks the first weight by bar speed; the app starts from a % of 1RM.'],
        ],
      },
    ],
  },
  linear: {
    short: ['5×5로 볼륨을 조금 더 하는 초보 선형 프로그램. 성공하면 매번 무게를 올려요.', 'A beginner linear program with a bit more volume (5×5). Add weight every time you make it.'],
    who: ['막 시작했고, 세트를 조금 더 하고 싶은 사람', 'Beginners who want a little more volume'],
    sections: [
      {
        title: ['종목별 처방', 'Per lift'],
        items: [
          ['{S} 5×5 · 매 훈련 (주 3회)', '{S} 5×5 · every session (3×/week)'],
          ['{B} 5×5 · {O}와 번갈아 (주 1.5회)', '{B} 5×5 · alternates with {O} (1.5×/week)'],
          ['{O} 5×5 · {B}와 번갈아 (주 1.5회)', '{O} 5×5 · alternates with {B} (1.5×/week)'],
          ['{D} 1×5 (주 1.5회)', '{D} 1×5 (1.5×/week)'],
        ],
      },
      { title: ['시작 무게', 'Starting weight'], items: [['1RM의 70%', '70% of 1RM']] },
      {
        title: ['증량', 'Progression'],
        items: [
          ['5세트 모두 5회를 하면 {S}·{B}·{O} +S, {D} +2S', 'All 5×5 made: {S}·{B}·{O} +S, {D} +2S'],
          ['같은 무게에서 3번 연속 실패하면 10% 디로드 후 다시 올라가요.', 'Three misses in a row at one weight: deload 10% and build back up.'],
        ],
      },
      {
        title: ['원래 프로그램과 다른 점', 'Versus the original'],
        items: [['바벨 로우 5×5는 벤치 날 훈련 뒤 "이어서 자유 훈련하기"에 자동으로 들어가요 (처음 벤치 1RM의 50%, 다 하면 +S).', 'Barbell rows 5×5 are added after bench days under “Continue with free training” (start at 50% of bench 1RM, +S when made).'],
          ['원래는 빈 바부터 시작하지만 앱은 1RM 비율로 시작해요.', 'The original starts with an empty bar; the app starts from a % of 1RM.']],
      },
    ],
  },
  gzclp: {
    short: ['무겁게 시작하고, 막히면 세트 구성을 바꿔서(5×3 → 6×2 → 10×1) 같은 무게로 계속 버텨요.', 'Start heavy; when you stall, change the set scheme (5×3 → 6×2 → 10×1) and keep the weight.'],
    who: ['초보 막바지~초중급, 선형으로 막히기 시작한 사람', 'Late beginners whose linear progress is starting to stall'],
    sections: [
      {
        title: ['종목별 처방 (T1)', 'Per lift (T1)'],
        items: [
          ['{S} {B} {D} {O} 모두 같은 규칙, 각각 주 1회 T1', '{S} {B} {D} {O} all follow the same rule, one T1 day each per week'],
          ['5×3+ : 4세트 × 3회 + 마지막 세트는 할 수 있는 만큼(암렙)', '5×3+: four sets of 3, last set as many reps as possible'],
        ],
      },
      { title: ['시작 무게', 'Starting weight'], items: [['추정 5RM(1RM의 약 86%)의 85% → 1RM의 약 73%', '85% of your est. 5RM (≈86% of 1RM) → about 73% of 1RM']] },
      {
        title: ['증량', 'Progression'],
        items: [['모든 세트 성공: {B}·{O} +S, {S}·{D} +2S', 'All sets made: {B}·{O} +S, {S}·{D} +2S']],
      },
      {
        title: ['막히면', 'When you stall'],
        items: [
          ['같은 무게로 6×2+ 로 바꿔요 → 또 막히면 10×1+', 'Same weight, switch to 6×2+ → stall again, 10×1+'],
          ['10×1+ 에서도 막히면 1RM 테스트 후 새 사이클(5×3+)', 'Stall at 10×1+: test your 1RM, then restart at 5×3+'],
        ],
      },
      {
        title: ['원래 프로그램과 다른 점', 'Versus the original'],
        items: [
          ['T2·T3는 T1 훈련 뒤 "이어서 자유 훈련하기"에 자동으로 들어가요. T2: {S}→{B}, {B}→{S}, {O}→{D}, {D}→{O} 3×10 (처음 1RM의 50%), 성공하면 증량, 막히면 3×8 → 3×6 → 85%로 3×10.', 'T2 and T3 are added after T1 under “Continue with free training”. T2 pairs {S}→{B}, {B}→{S}, {O}→{D}, {D}→{O} at 3×10 (start 50% of 1RM); add weight when made, else 3×8 → 3×6 → 85% at 3×10.'],
          ['T3 3×15+: {S}·{B} 날 랫풀다운, {O}·{D} 날 덤벨 로우. 무게는 처음에 직접 넣고, 마지막 세트 25회 이상이면 +S.', 'T3 3×15+: lat pulldown on {S}/{B} days, dumbbell row on {O}/{D} days. Enter the first weight; +S once the last set hits 25.'],
          ['원래는 10×1 이후 5RM을 다시 재요. 앱은 1RM 테스트로 대신해요.', 'The original retests a 5RM after 10×1; the app uses a 1RM test.'],
        ],
      },
    ],
  },
  texas: {
    short: ['한 주를 볼륨 · 회복 · 강도 날로 나눠요. 금요일(강도일) 5회 신기록에 성공하면 다음 주 무게가 다 같이 올라요.', 'Each week splits into volume, recovery and intensity days. Hit a new 5-rep PR on intensity day and next week goes up.'],
    who: ['매 훈련 증량은 끝났지만 매주 증량은 되는 초중급', 'Early intermediates who can still progress weekly'],
    sections: [
      {
        title: ['한 주 흐름', 'The week'],
        items: [
          ['볼륨 (월): 5×5 @ 강도일 목표의 90%', 'Volume (Mon): 5×5 @ 90% of the intensity target'],
          ['회복 (수): 2×5 @ 볼륨 무게의 80%', 'Recovery (Wed): 2×5 @ 80% of the volume weight'],
          ['강도 (금): 1×5 @ 강도일 목표 = 이번 주 5회 신기록', 'Intensity (Fri): 1×5 @ the target, a new 5-rep PR'],
        ],
      },
      {
        title: ['종목별 처방', 'Per lift'],
        items: [
          ['{S} 볼륨 → 회복 → 강도, 주 3회', '{S} volume → recovery → intensity, 3×/week'],
          ['{B}와 {O} 주마다 번갈아: 월 볼륨 → 금 강도 → 다음 주 수 회복 (2주 한 바퀴)', '{B} and {O} alternate weekly: Mon volume → Fri intensity → next Wed recovery (2-week loop)'],
          ['{D} 강도일처럼 1×5 한 세트, 주 1회', '{D} one set of 5 like an intensity day, once a week'],
        ],
      },
      { title: ['시작 무게', 'Starting weight'], items: [['강도일 목표 = 1RM의 85% (종목 화면에 "강도일 목표"로 보여요)', 'Intensity target = 85% of 1RM (shown as “Intensity-day target”)']] },
      {
        title: ['증량', 'Progression'],
        items: [
          ['강도일에 5회 성공: 목표 {S}·{B}·{O} +S, {D} +2S → 다음 주 볼륨·회복도 같이 올라요.', 'Make 5 on intensity day: target {S}·{B}·{O} +S, {D} +2S, and volume/recovery follow.'],
          ['강도일 3번 연속 실패하면 목표를 10% 내려요.', 'Miss intensity day three times in a row and the target drops 10%.'],
          ['볼륨·회복일은 무게가 안 바뀌고 다음 날로 넘어가요. "다음 날로" 버튼으로 건너뛸 수도 있어요.', 'Volume and recovery days just move you to the next day. “Next day” skips ahead.'],
        ],
      },
    ],
  },
  '531': {
    short: ['트레이닝 맥스(1RM의 90%)를 기준으로 4주씩 돌아요. 주마다 마지막 세트는 암렙, 4주 뒤 트레이닝 맥스를 올려요.', '4-week waves off a training max (90% of 1RM). The last set each week is AMRAP; the TM goes up after each wave.'],
    who: ['천천히 오래 꾸준히 올리고 싶은 중급', 'Intermediates who want slow, steady, long-term progress'],
    sections: [
      {
        title: ['4주 흐름 (트레이닝 맥스 기준)', '4-week wave (of training max)'],
        items: [
          ['1주: 65% × 5 · 75% × 5 · 85% × 5+', 'Wk 1: 65% × 5 · 75% × 5 · 85% × 5+'],
          ['2주: 70% × 3 · 80% × 3 · 90% × 3+', 'Wk 2: 70% × 3 · 80% × 3 · 90% × 3+'],
          ['3주: 75% × 5 · 85% × 3 · 95% × 1+', 'Wk 3: 75% × 5 · 85% × 3 · 95% × 1+'],
          ['4주 디로드: 40% · 50% · 60% × 5', 'Wk 4 deload: 40% · 50% · 60% × 5'],
          ['1~3주는 첫 세트 무게로 5×5 더 (FSL)', 'Weeks 1–3 add 5×5 at the first-set weight (FSL)'],
        ],
      },
      {
        title: ['종목별', 'Per lift'],
        items: [['{S} {B} {D} {O} 각각 주 1회, 하루 한 종목 (주 4일)', '{S} {B} {D} {O} once a week each, one lift per day (4 days)']],
      },
      {
        title: ['증량', 'Progression'],
        items: [
          ['4주가 끝나면 트레이닝 맥스 {B}·{O} +S, {S}·{D} +2S', 'After each wave the TM goes up: {B}·{O} +S, {S}·{D} +2S'],
          ['3주차 암렙을 한 개도 못 하면 다음 사이클 트레이닝 맥스 −10%', 'Fail the week-3 AMRAP and the next TM drops 10%'],
          ['훈련하면 자동으로 다음 주로 넘어가요.', 'Each session moves you to the next week automatically.'],
        ],
      },
    ],
  },
  candito: {
    short: ['주마다 목적이 바뀌는 6주 블록: 근지구력 → 근비대 → 선형 강도 → 고중량 적응 → 최대 근력 → 테스트.', 'A 6-week block where each week has its own goal, ending in a test.'],
    who: ['정해진 기간 뒤에 1RM을 재고 싶은 중급', 'Intermediates who want to peak and test on a schedule'],
    sections: [
      {
        title: ['주차별 (기준 1RM 대비)', 'Week by week (% of base 1RM)'],
        items: [
          ['1주 근지구력: 80% × 6 × 4세트', 'Wk 1 conditioning: 80% × 6 × 4'],
          ['2주 근비대: 82.5% × 8 × 3세트, 마지막은 암렙', 'Wk 2 hypertrophy: 82.5% × 8 × 3, last set AMRAP'],
          ['3주 선형 강도: 87.5% × 4~6 × 3세트, 마지막은 암렙', 'Wk 3 linear max: 87.5% × 4–6 × 3, last set AMRAP'],
          ['4주 고중량 적응: 90% × 3 × 2세트 + 70% × 3 × 3 빠르게', 'Wk 4 heavy: 90% × 3 × 2, then 70% × 3 × 3 fast'],
          ['5주 최대 근력: 95% × 1~4 (한 세트, 할 수 있는 만큼)', 'Wk 5 max strength: 95% × 1–4, one set'],
          ['6주: 1RM 테스트', 'Wk 6: 1RM test'],
        ],
      },
      {
        title: ['종목별', 'Per lift'],
        items: [
          ['{S} {B} 위 표 그대로', '{S} {B} as above'],
          ['{D} 세트 수만 줄여요 (1·2·3·4주 2세트)', '{D} fewer sets (2 sets in weeks 1–4)'],
        ],
      },
      {
        title: ['기준 조정', 'Adjusting the base'],
        items: [
          ['3주차에 모든 세트 6회를 하면 기준 1RM +2.5%', 'Hit 6 reps on every week-3 set: base +2.5%'],
          ['정한 횟수를 못 채우면 기준 1RM −2.5%', 'Miss a required rep: base −2.5%'],
        ],
      },
      {
        title: ['원래 프로그램과 다른 점', 'Versus the original'],
        items: [
          ['원래는 주 4~5일로 같은 주에 여러 번 해요. 앱은 한 번 훈련하면 다음 주로 넘어가요.', 'The original trains 4–5 days a week; in the app one session = one week.'],
          ['세부 퍼센트는 원래 구조를 따라 앱에 맞게 정한 값이에요.', 'Exact percentages follow the original structure, adapted for the app.'],
        ],
      },
    ],
  },
  stlog: {
    short: ['탑세트 하나와 백오프 3세트. 세트가 끝나면 RPE만 고르면 다음 무게를 앱이 정해요.', 'One top set plus three back-offs. Pick an RPE after each set and the app sets the next weights.'],
    who: ['RPE로 그날 컨디션을 반영하며 꾸준히 올리고 싶은 중급', 'Intermediates who want RPE-driven, steady progress'],
    sections: [
      {
        title: ['단계 (1RM 대비)', 'Stages (% of 1RM)'],
        items: [
          ['근비대: 같은 무게 8회 × 4세트 @70%, 기본 4세션 (설정에서 3~8, 새 사이클부터, 백오프 없음)', 'Hypertrophy: 4 straight sets of 8 @70%, 4 sessions by default (3–8 in settings, from a new cycle, no back-offs)'],
          ['1단계: 탑 5회 @84% + 백오프 69% × 3세트', 'Stage 1: top 5 @84% + back-offs @69% × 3'],
          ['2단계: 탑 3회 @89% + 백오프 74% × 3세트', 'Stage 2: top 3 @89% + back-offs @74% × 3'],
          ['3단계: 탑 2회 @92% + 백오프 77% × 3세트', 'Stage 3: top 2 @92% + back-offs @77% × 3'],
          ['4단계: 1RM 테스트 (1차 90% → 2차 1RM − S → 3차 PR)', 'Stage 4: 1RM test (90% → 1RM − S → PR attempt)'],
        ],
      },
      {
        title: ['백오프 횟수', 'Back-off reps'],
        items: [
          ['{S} 8 → 8 → 6 → 5회 (맨 앞은 근비대)', '{S} 8 → 8 → 6 → 5 (first is hypertrophy)'],
          ['{B} 8 → 8 → 6 → 5회', '{B} 8 → 8 → 6 → 5'],
          ['{D} 8 → 6 → 5 → 4회', '{D} 8 → 6 → 5 → 4'],
        ],
      },
      {
        title: ['다음 무게 (RPE)', 'Next weights (RPE)'],
        items: [
          ['탑세트: RPE 8 이하 +S · 9 유지 · 9.5 이상이나 실패 −S', 'Top set: RPE ≤8 +S · 9 same · 9.5+ or fail −S'],
          ['백오프 마지막 세트: RPE 8 이하 +S · 9 이상 유지 · 실패 −S', 'Last back-off: RPE ≤8 +S · 9+ same · fail −S'],
          ['탑세트가 RPE 10이면 그날 남은 백오프를 바로 −S', 'Top set at RPE 10: remaining back-offs drop S right away'],
          ['근비대는 RPE 7~8, 마지막 세트 기준: 7 이하 +S · 8 유지 · 9 이상 −S', 'Hypertrophy stays at RPE 7–8 (last set): ≤7 +S · 8 same · 9+ −S'],
          ['탑세트 증량 없이 2번 연속 끝나면 다음 단계로 자동 이동 (근비대는 정해 둔 세션 수가 차면 이동, 끝나면 디로드 한 주 권장)', 'Two sessions in a row without a top-set increase: next stage automatically (hypertrophy moves on after its set number of sessions; deload a week after)'],
        ],
      },
      { title: ['종목별', 'Per lift'], items: [['{S} {B} {D} 각각 주 1회 권장. OHP는 처방이 없어서 OHP 탭에서 자유 기록해요.', '{S} {B} {D} once a week each. OHP is free logging in its tab.']] },
    ],
  },
  sheiko: {
    short: ['1RM의 65~85%로 여러 번 나눠 올라가는 피라미드 세트를 자주 해요. 기술과 누적 볼륨으로 강해지는 방식이에요.', 'Frequent pyramid sets mostly at 65–85% of 1RM. Strength through technique and total volume.'],
    who: ['많이 해도 회복이 되고, 고중량보다 자주 하는 걸 좋아하는 고급', 'Advanced lifters who recover well and like frequent practice'],
    sections: [
      {
        title: ['블록 (1RM % × 횟수 × 세트)', 'Blocks (% × reps × sets)'],
        items: [
          ['준비 4회 · A날: 65×4, 70×3×2, 75×3×4', 'Prep ×4 · A: 65×4, 70×3×2, 75×3×4'],
          ['준비 · B날: 65×5, 75×4, 80×3×4', 'Prep · B: 65×5, 75×4, 80×3×4'],
          ['강화 4회 · A날: 70×3, 80×3×2, 85×2×4', 'Build ×4 · A: 70×3, 80×3×2, 85×2×4'],
          ['강화 · B날: 70×3, 80×2×2, 85×2×2, 90×1×2', 'Build · B: 70×3, 80×2×2, 85×2×2, 90×1×2'],
          ['피킹 2회 · A날: 70×3, 80×2, 90×1×2, 80×3×2', 'Peak ×2 · A: 70×3, 80×2, 90×1×2, 80×3×2'],
          ['피킹 · B날: 70×3, 80×2×2, 85×1×2 → 그다음 1RM 테스트', 'Peak · B: 70×3, 80×2×2, 85×1×2 → then 1RM test'],
        ],
      },
      {
        title: ['종목별', 'Per lift'],
        items: [
          ['{S} {B} 위 표 그대로, 주 2회', '{S} {B} as above, 2×/week'],
          ['{D} 세트 수 절반(올림), 주 1회', '{D} half the sets (rounded up), once a week'],
        ],
      },
      {
        title: ['무게', 'Loads'],
        items: [
          ['무게는 1RM 비율로 고정이고 RPE로 바뀌지 않아요. 테스트로 1RM이 오르면 다음 블록이 같이 올라요.', 'Loads are fixed % of 1RM, not RPE-adjusted. A higher test max lifts the next block.'],
          ['웜업은 첫 본세트 무게까지만 해요 (본세트가 피라미드라서).', 'Warm-ups stop at the first work set, since the work sets ramp up.'],
        ],
      },
      { title: ['원래 프로그램과 다른 점', 'Versus the original'], items: [['원래 Sheiko 프로그램 표를 그대로 옮긴 게 아니라 같은 방식으로 앱에 맞게 짠 거예요.', 'Not a copy of a specific Sheiko sheet; built in the same style for the app.']] },
    ],
  },
  conjugate: {
    short: ['ME 날은 그날 최고 싱글까지, DE 날은 가벼운 무게로 빠르게 여러 세트. 최대 근력과 속도를 같이 키워요.', 'Max-effort days work up to a top single; dynamic-effort days move light weights fast.'],
    who: ['변형 종목·밴드·체인을 쓸 수 있고 스스로 조절할 줄 아는 고급', 'Advanced lifters comfortable with variations, bands and self-regulation'],
    sections: [
      {
        title: ['ME (최대 노력)', 'Max effort'],
        items: [
          ['탑 싱글 하나. 시작은 1RM의 90%', 'One top single, starting at 90% of 1RM'],
          ['다음 ME: RPE 8 이하 +2S · 9 +S · 9.5~10 유지 · 실패 −S', 'Next ME: RPE ≤8 +2S · 9 +S · 9.5–10 same · fail −S'],
          ['ME 날마다 변형 종목이 바뀌어요 (3주 한 바퀴). {S} 박스 스쿼트 → 프론트 스쿼트 → 굿모닝, {B} 플로어 프레스 → 보드 프레스 → 클로즈그립 벤치, {D} 랙 풀 → 디피싯 데드 → 스모 데드', 'The ME lift changes every ME day (3-week loop). {S} box squat → front squat → good morning, {B} floor press → board press → close-grip bench, {D} rack pull → deficit deadlift → sumo deadlift'],
          ['변형마다 목표를 따로 기억해요. 처음엔 1RM의 90% × 변형 비율 (예: 프론트 스쿼트 80%). 변형 기록은 본 종목 추정 1RM·PR에 안 들어가요.', 'Each variation keeps its own target, starting at 90% of 1RM × a ratio (e.g. front squat 80%). Variation sessions don’t count toward the main lift’s est. 1RM or PRs.'],
        ],
      },
      {
        title: ['DE (속도) · 3주 파동', 'Dynamic effort · 3-week wave'],
        items: [
          ['{S} 10×2 @ 50% → 55% → 60%', '{S} 10×2 @ 50% → 55% → 60%'],
          ['{B} 9×3 @ 50%', '{B} 9×3 @ 50%'],
          ['{D} 8×1 @ 60% → 65% → 70%', '{D} 8×1 @ 60% → 65% → 70%'],
          ['원래는 밴드·체인을 걸어요. 무게만 앱이 정해요.', 'The original adds bands/chains; the app sets the bar weight only.'],
        ],
      },
      { title: ['흐름', 'Flow'], items: [['ME → DE → ME … 번갈아. 종목마다 주 2회 (ME 1 + DE 1).', 'ME → DE → ME… alternating, 2×/week per lift (1 ME + 1 DE).']] },
    ],
  },
  rts: {
    short: ['목표 RPE에 맞춘 탑세트 하나 + 10~15% 내린 백오프. 볼륨일 · 파워일 · 근력일을 돌고, 탑세트 RPE로 추정 1RM을 고쳐 다음 무게를 정해요.', 'One top set to a target RPE, back-offs 10–15% lighter. Rotates volume, power and strength days and updates your est. max from each top set.'],
    who: ['RPE를 정확히 고를 수 있고, 그날 컨디션대로 하고 싶은 고급', 'Advanced lifters who rate RPE accurately and train to the day'],
    sections: [
      {
        title: ['블록', 'Blocks'],
        items: [
          ['근비대 6회 → 근력 6회 → 피킹 3회 → 1RM 테스트', 'Hypertrophy ×6 → Strength ×6 → Peak ×3 → 1RM test'],
          ['블록 안에서 볼륨일 → 파워일 → 근력일 순서로 돌아요.', 'Inside each block: volume → power → strength day, repeating.'],
        ],
      },
      {
        title: ['근비대 블록', 'Hypertrophy block'],
        items: [
          ['볼륨일: 탑 8회 @8 + 백오프 −15% × 8 × 3', 'Volume: top 8 @8 + back-offs −15% × 8 × 3'],
          ['파워일: 4회 × 3세트 @6, 빠르게', 'Power: 3 × 4 @6, fast'],
          ['근력일: 탑 6회 @8 + 백오프 −10% × 6 × 2', 'Strength: top 6 @8 + back-offs −10% × 6 × 2'],
        ],
      },
      {
        title: ['근력 블록', 'Strength block'],
        items: [
          ['볼륨일: 탑 5회 @8 + 백오프 −15% × 5 × 3', 'Volume: top 5 @8 + back-offs −15% × 5 × 3'],
          ['파워일: 3회 × 4세트 @6', 'Power: 4 × 3 @6'],
          ['근력일: 탑 3회 @9 + 백오프 −10% × 3 × 2', 'Strength: top 3 @9 + back-offs −10% × 3 × 2'],
        ],
      },
      {
        title: ['피킹 블록', 'Peak block'],
        items: [
          ['볼륨일: 탑 3회 @8 + 백오프 −10% × 3 × 2', 'Volume: top 3 @8 + back-offs −10% × 3 × 2'],
          ['파워일: 2회 × 3세트 @6', 'Power: 3 × 2 @6'],
          ['근력일: 탑 1회 @9 + 백오프 −10% × 2 × 2', 'Strength: top single @9 + back-offs −10% × 2 × 2'],
        ],
      },
      {
        title: ['종목별 · 무게', 'Per lift · loads'],
        items: [
          ['{S} {B} 주 3회 (볼륨·파워·근력일 한 번씩)', '{S} {B} 3×/week (one of each day)'],
          ['{D} 주 2회 (볼륨·근력일, 파워일 없음), 백오프 한 세트 적게', '{D} 2×/week (volume and strength days, no power day), one fewer back-off set'],
          ['무게 = 추정 1RM ÷ RPE 표. 탑세트 RPE로 추정 1RM을 고치고, 실패하면 −2.5%', 'Load = est. max via the RPE chart. Each top set updates the est. max; a miss drops it 2.5%'],
        ],
      },
    ],
  },
  free: {
    short: ['프로그램 없이 내가 정한 무게로 기록해요.', 'Log your own weights without a program.'],
    who: ['정해진 프로그램 없이 기록만 하고 싶은 사람', 'Anyone who just wants to log'],
    sections: [{ title: ['무게', 'Weights'], items: [['지난번 가장 무거운 본세트 무게를 다음에 보여줘요. 자동 증량은 없어요.', 'Shows the heaviest work set from last time. No automatic increases.']] }],
  },
}

export const COMMON_NOTES = COMMON
