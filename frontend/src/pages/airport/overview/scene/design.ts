/** 3D 지도 디자인 설정 — 선은 [두께(px), 색], 면은 색, dim 은 다른 층 불투명도(%) */
export type Stroke = [number, string]
export interface DesignPrefs {
  terminal: Stroke
  building: Stroke
  site: Stroke
  green: Stroke
  taxi: Stroke
  road: Stroke
  floor: Stroke
  land: string
  field: string
  grass: string
  apron: string
  runway: string
  sea: string
  roof: string
  wall: string
  hover: string
  accent: string
  dim: number
}

export const DESIGN_DEFAULTS: DesignPrefs = {
  terminal: [2.25, '#323232'],
  building: [1.4, '#595959'],
  site: [1.45, '#808080'],
  green: [1.15, '#909090'],
  taxi: [1.1, '#878787'],
  road: [1.05, '#898989'],
  floor: [1, '#363636'],
  land: '#f3f3f3',
  field: '#e6e6e6',
  grass: '#dcdcdc',
  apron: '#d3d3d3',
  runway: '#838383',
  sea: '#bfd8ea',
  roof: '#fafafa',
  wall: '#e2e2e2',
  hover: '#c0c0c0',
  accent: '#111111',
  dim: 22,
}

export const PREF_KEY = 'skyprint.icn.appearance.1'

export const copyPrefs = (x: DesignPrefs): DesignPrefs => JSON.parse(JSON.stringify(x))

const isColor = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)

export function validPrefs(x: unknown): x is DesignPrefs {
  if (!x || typeof x !== 'object') return false
  const o = x as Record<string, unknown>
  return Object.entries(DESIGN_DEFAULTS).every(([k, v]) => {
    const got = o[k]
    if (Array.isArray(v)) return Array.isArray(got) && Number.isFinite(got[0]) && got[0] >= 0 && got[0] <= 5 && isColor(got[1])
    if (k === 'dim') return Number.isFinite(got) && (got as number) >= 0 && (got as number) <= 100
    return isColor(got)
  })
}

export function loadPrefs(): DesignPrefs {
  try {
    const x = JSON.parse(localStorage.getItem(PREF_KEY) ?? 'null')
    if (validPrefs(x)) return copyPrefs(x)
  } catch {
    /* 저장값이 없으면 기본값 */
  }
  return copyPrefs(DESIGN_DEFAULTS)
}

export const LINE_KEYS = ['terminal', 'building', 'site', 'green', 'taxi', 'road', 'floor'] as const
export type LineKey = (typeof LINE_KEYS)[number]
export type ColorKey = Exclude<keyof DesignPrefs, LineKey | 'dim'>

/** 설정 패널의 묶음과 라벨 */
export const PREF_GROUPS: { title: string; items: [keyof DesignPrefs, string][] }[] = [
  {
    title: '선 두께와 색',
    items: [['terminal', '터미널'], ['building', '일반 건물'], ['site', '부지·계류장'], ['green', '녹지 경계'], ['taxi', '유도로'], ['road', '도로'], ['floor', '층별 모형']],
  },
  {
    title: '지도 면 색상',
    items: [['roof', '터미널'], ['wall', '일반 건물'], ['land', '육지'], ['field', '공항 부지'], ['grass', '녹지'], ['apron', '계류장'], ['runway', '활주로'], ['sea', '바다']],
  },
  { title: '강조 효과', items: [['hover', '호버 면'], ['accent', '호버 선'], ['dim', '다른 층 불투명도']] },
]
