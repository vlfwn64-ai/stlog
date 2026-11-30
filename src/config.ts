// Supabase 연결 정보 (공개용 값만. secret / service_role 키는 절대 넣지 말 것)
export const SUPABASE_URL = 'https://qczsqdzmkcejvetiosae.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_4rd_ijYQrthuRimAfQL9LQ_n7IcRU6S'

/** 미리보기 빌드 (/stlog/preview/): 기록을 따로 두고, 클라우드는 읽기만 한다 */
export const PREVIEW = import.meta.env.VITE_PREVIEW === '1'
