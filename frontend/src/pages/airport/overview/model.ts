import type { QueueRow } from '../../../api/airportFeed'

export type TermKey = 'T1' | 'T2'
export const TERM_NAMES = { T1: '제1터미널', T2: '제2터미널', CA: '탑승동' } as const

export const fmt = (n: number) => n.toLocaleString('ko-KR')
export const hh = (h: number) => `${String(h).padStart(2, '0')}:00`
export const hourRange = (h: number) => `${hh(h)}–${hh(h + 1)}`

/** 대기시간(분) → 혼잡 단계 0~3 */
export const grade = (min: number) => (min < 10 ? 0 : min < 20 ? 1 : min < 30 ? 2 : 3)
export const GRADE_LABEL = ['원활', '보통', '혼잡', '매우혼잡'] as const
export const GRADE_TONE = ['#2468b2', '#14734f', '#a65300', '#b32f2d'] as const
export const level = (min: number) => GRADE_LABEL[grade(min)]

export interface TermStats {
  avg: number
  max: QueueRow
}

/** 운영 중인 구역의 단순 평균 대기시간과 최장 구역 */
export function termStats(rows: QueueRow[]): TermStats {
  return {
    avg: Math.round(rows.reduce((n, a) => n + a[1], 0) / Math.max(1, rows.length)),
    max: rows.reduce((x, y) => (x[1] > y[1] ? x : y)),
  }
}

/** 시연용 시각 선택 (12.05 KST). 값은 0시부터 지난 시간. */
export const CLOCK_OPTIONS = [
  { value: 6, label: '06:00' },
  { value: 7.5, label: '07:30' },
  { value: 8, label: '08:00' },
  { value: 12, label: '12:00' },
]

/** 시간당 출국 여객 가정 용량 */
export const CAPACITY = 8000
/** 차트가 보여 주는 날 — departureForecast 의 [day*2, day*2+1] (1 = 12.05) */
export const DAY = 1
