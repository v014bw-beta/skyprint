// docs/design.md 색 체계 — 역할색과 상태색 분리
export const AIRPORT = '#00b894'
export const HIGHLIGHT = '#1f2a6b' // 연결 하이라이트(남색 테두리)
export const INK = '#1d2329'
export const INK_MUTED = '#5c6670'
export const GRID = '#e6e9ec'


export const OVER = 1.0 // 혼잡지수 병목 기준

/** 대기 발생 = 처리량을 넘은 승객이 남아 있음. 도면·표의 ▲ 기준. */
export const hasQueue = (d?: { queue_pax: number }) => (d?.queue_pax ?? 0) > 0

export const TERMINAL = 'T1' // 1차 화면 범위

const MIN_ALPHA = 0.06 // 가장 한산해도 칸 윤곽은 보이게
export const SCALE_MIN = 0.3 // 이 이하는 가장 옅게 — 차이가 잘 보이도록 0.3~1.0 에 펼침
export const SCALE_MAX = OVER // 이 이상(처리량 도달)은 가장 진하게

/** 혼잡지수 SCALE_MIN → SCALE_MAX 를 공항색(#00b894) 한 색의 투명도로 매핑 */
export function congestionAlpha(ci: number): number {
  const t = Math.max(0, Math.min(1, (ci - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)))
  return MIN_ALPHA + (1 - MIN_ALPHA) * t
}

export function congestionColor(ci: number): string {
  return `rgba(0, 184, 148, ${congestionAlpha(ci).toFixed(3)})`
}

/** 반투명 공항색 위 글자색 — 흰 글자는 대비가 3:1 미만이라 항상 진한 잉크 */
export function inkOn(_fill: string): string {
  return INK
}

export const hourLabel = (h: number) => `${String(h).padStart(2, '0')}시`
