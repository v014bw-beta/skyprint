/**
 * 인천공항 개요 화면에 쓰는 고정 자료 (시안 HTML에 박혀 있던 값을 그대로 옮김).
 * - geo.json: 3D 지도용 평면 좌표(미터, origin 기준). OpenFreeMap © OpenMapTiles · OpenStreetMap(ODbL)
 * - queue-seed.json: 출국장 대기(T1·T2)와 입국장 도착편 수집본 — GitHub 갱신 전 첫 화면 값
 * - passenger-notice-20261205.json: 인천공항공사 승객예고(구역 × 시간)
 * - departure-forecast.json: 시간대별 예상 출국 여객 [12.04 T1, 12.04 T2, 12.05 T1, 12.05 T2]
 */
import forecast from './departure-forecast.json'
import geoJson from './geo.json'
import notice from './passenger-notice-20261205.json'
import seed from './queue-seed.json'

/** 링·선은 [x0, y0, x1, y1, …] 평면 좌표(미터). 다각형은 [바깥 링, 구멍 링…]. */
export type FlatRing = number[]
export type Polygon = FlatRing[]

export interface Geo {
  origin: [number, number]
  frame: [number, number, number, number]
  land: Polygon[]
  aerodrome: Polygon[]
  grass: Polygon[]
  apron: Polygon[]
  runwayArea: Polygon[]
  taxi: FlatRing[]
  road: FlatRing[]
  motorway: FlatRing[]
  buildings: { p: FlatRing[]; h?: number }[]
  terminals: Record<string, { p: FlatRing[]; c?: [number, number]; tiers?: unknown }>
  gates: Record<string, [number, number]>
  credit: string
}

export interface PassengerNotice {
  date: string
  terminal: 'T1' | 'T2'
  source: string
  arrivals: Record<string, number[]>
  departures: Record<string, number[]>
  hourlyTotals: { arrivals: number[]; departures: number[] }
  publishedTotals: { arrivals: number; departures: number }
}

export const geo = geoJson as unknown as Geo
export const passengerNotice = notice as unknown as PassengerNotice[]
export const departureForecast = forecast as number[][]
export const queueSeed = seed as unknown[]
