/**
 * 공항 개요 화면의 관측 자료.
 * 첫 화면은 저장본(queue-seed.json)으로 그리고, 팀 수집 저장소(GitHub)의 최신 파일을 3분마다 확인해 더 새로우면 바꾼다.
 * 백엔드를 거치지 않는다 — 공개 저장소의 정적 파일만 읽으므로 인증키가 필요 없다.
 *  - state[0], state[1]: T1·T2 출국장 대기 (data/raw/icn_t{1,2}_queue/YYYYMMDD/…Z.json)
 *  - state[2]: 입국장 도착편 (data/mart/arrival_hall.json 의 latest)
 */
import { queueSeed } from '../data/icn'

export const FEED_REPO = 'sekwak1/SKYPRINT-wait-time'
const SYNC_MS = 180_000
const MIN_GAP_MS = 150_000

export type QueueStatus = 'open' | 'inactive' | 'unknown'
/** [구역 이름("1번 서편"), 대기시간(분), 대기인원(명), 운영 상태] */
export type QueueRow = [label: string, waitMin: number, waitLength: number, status: QueueStatus]

export interface QueueState {
  data: QueueRow[]
  time: number
  stamp: string // "12.17 10:56"
}

export interface ArrivalFlight {
  fn: string
  from: string
  term: 'T1' | 'T2'
  hall: string
  gate: string
  sta: string
  eta: string
  pax: number
  korean: number
  foreigner: number
}

export interface ArrivalState {
  data: { t: string; flights: ArrivalFlight[] }
  time: number
  stamp: string
}

export type FeedState = [QueueState, QueueState, ArrivalState]

interface RawQueue {
  api: string
  collected_at_utc: string
  rows: { gateId: string; waitTime: string; waitLength: string; occurtime: string; operatingTime?: string }[]
}

const SIDE_ORDER = '서동ABCD'

function parseQueue(x: RawQueue, i: number): QueueState {
  const time = Date.parse(x.collected_at_utc)
  if (x.api !== `icn_t${i + 1}_queue` || !Number.isFinite(time) || !x.rows.length) throw Error('queue')
  const valid = x.rows.map((r) => r.occurtime).filter((t) => /^\d{14}$/.test(t)).sort().pop()
  if (!valid) throw Error('time')
  const now = `${valid.slice(8, 10)}:${valid.slice(10, 12)}`
  const data = x.rows
    .map((r): QueueRow => {
      const [, num, side] = /^DG(\d+)_([EWABCD])$/.exec(r.gateId) ?? []
      const label = `${num}번 ${({ W: '서편', E: '동편' } as Record<string, string>)[side] ?? side}`
      const ok = /^\d+$/.test(r.waitTime) && /^\d+$/.test(r.waitLength)
      const schedule = /^(\d\d:\d\d)~(\d\d:\d\d)$/.exec(r.operatingTime?.trim() ?? '')
      // 운영시간이 자정을 넘기면(22:00~06:00) 둘 중 하나만 맞으면 운영 중
      const open = schedule
        ? schedule[1] < schedule[2]
          ? schedule[1] <= now && now < schedule[2]
          : schedule[1] <= now || now < schedule[2]
        : Number(r.waitLength) > 0
      return [label, +r.waitTime, +r.waitLength, ok && open ? 'open' : schedule && !open ? 'inactive' : 'unknown']
    })
    .sort(
      (a, b) =>
        parseInt(a[0]) - parseInt(b[0]) ||
        SIDE_ORDER.indexOf(a[0].split(' ')[1][0]) - SIDE_ORDER.indexOf(b[0].split(' ')[1][0]),
    )
  if (!data.some((a) => a[3] === 'open') || new Set(data.map((a) => a[0])).size !== data.length) throw Error('missing')
  return {
    data,
    time,
    stamp: `${valid.slice(4, 6)}.${valid.slice(6, 8)} ${valid.slice(8, 10)}:${valid.slice(10, 12)}`,
  }
}

function parseArrival(x: ArrivalState['data']): ArrivalState {
  const okFlight = (f: ArrivalFlight) =>
    /^T[12]$/.test(f.term) &&
    /^[A-Z0-9]{1,5}$/.test(f.hall) &&
    [f.korean, f.foreigner, f.pax].every((n) => Number.isInteger(n) && n >= 0) &&
    f.korean + f.foreigner === f.pax
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(x.t) || !x.flights?.length || !x.flights.every(okFlight)) throw Error('arrival')
  return { time: Date.parse(`${x.t}:00+09:00`), stamp: x.t.slice(5).replace('-', '.').replace('T', ' '), data: x }
}

function parse(x: unknown, i: number): QueueState | ArrivalState {
  return i === 2 ? parseArrival(x as ArrivalState['data']) : parseQueue(x as RawQueue, i)
}

const storageKey = (i: number) => `icn-sync-v2-${i}`

// 저장본과 이 브라우저에 남겨 둔 최근 수집본 중 더 새로운 쪽으로 시작
let state = queueSeed.map((x, i) => {
  const a = parse(x, i)
  try {
    const b = parse(JSON.parse(localStorage.getItem(storageKey(i)) ?? 'null'), i)
    if (b.time >= a.time) return b
  } catch {
    /* 저장된 값이 없거나 형식이 다르면 저장본 사용 */
  }
  return a
}) as FeedState

let status = '저장 자료 · GitHub 확인 중'
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

async function get(url: string) {
  const r = await fetch(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(14000) })
  if (!r.ok) throw Error('offline')
  return r.json()
}

let busy = false
let last = 0
async function sync() {
  if (busy || document.hidden || Date.now() - last < MIN_GAP_MS) return
  busy = true
  last = Date.now()
  let changed = false
  const next = [...state] as FeedState
  try {
    const tree = await get(`https://api.github.com/repos/${FEED_REPO}/git/trees/main?recursive=1`)
    if (tree.truncated || !Array.isArray(tree.tree)) throw Error()
    const raw = `https://raw.githubusercontent.com/${FEED_REPO}/main/`
    const paths: string[] = tree.tree.map((f: { path: string }) => f.path)
    const tasks = await Promise.allSettled(
      state.map(async (old, i) => {
        const path =
          i === 2
            ? 'data/mart/arrival_hall.json'
            : paths.filter((p) => new RegExp(`^data/raw/icn_t${i + 1}_queue/[0-9]{8}/[0-9]{8}T[0-9]{6}Z[.]json$`).test(p)).sort().pop()
        if (!path) throw Error()
        const obj = await get(raw + path)
        const x = i === 2 ? obj.latest : obj
        const newer = parse(x, i)
        if (newer.time < old.time) throw Error()
        if (JSON.stringify(newer) !== JSON.stringify(old)) {
          next[i] = newer
          changed = true
          try {
            localStorage.setItem(storageKey(i), JSON.stringify(x))
          } catch {
            /* 저장 공간이 없어도 화면은 갱신 */
          }
        }
      }),
    )
    status = tasks.some((t) => t.status === 'rejected')
      ? '일부 갱신 실패 · 마지막 자료 유지'
      : `GitHub 확인 ${new Date().toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false })}`
  } catch {
    status = '연결 확인 필요 · 저장 자료 표시'
  } finally {
    busy = false
    if (changed) state = next
    snapshot = { state, status }
    emit()
  }
}

let snapshot = { state, status }
let started = false

/** useSyncExternalStore 용 구독. 첫 구독 때 동기화를 시작한다. */
export function subscribeFeed(listener: () => void) {
  listeners.add(listener)
  if (!started) {
    started = true
    void sync()
    setInterval(() => void sync(), SYNC_MS)
    document.addEventListener('visibilitychange', () => void sync())
  }
  return () => {
    listeners.delete(listener)
  }
}

export const getFeedSnapshot = () => snapshot

/** 운영 중인 구역만 (T1, T2) */
export const openRows = (s: FeedState) => [s[0], s[1]].map((x) => x.data.filter((a) => a[3] === 'open'))

/** "T1 12.17 10:56 · T2 12.17 10:56" */
export const feedStamps = (s: FeedState) => [s[0], s[1]].map((x, i) => `T${i + 1} ${x.stamp}`).join(' · ')
