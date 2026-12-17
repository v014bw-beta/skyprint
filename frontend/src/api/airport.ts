export type DataSource = 'live' | 'snapshot' | 'sample'

export interface Hall {
  id: string
  terminal: 'T1' | 'T2'
  name: string
  capacity: number
}

export interface HallHour {
  hour: number
  hall_id: string
  expected_pax: number
  congestion_index: number
  queue_pax: number
  wait_min: number
}

export interface DepartureCrowd {
  airport: string
  date: 0 | 1
  source: DataSource
  collected_at: string | null
  error: string | null
  assumed_capacity: boolean
  halls: Hall[]
  hours: HallHour[]
}

export async function fetchDepartureCrowd(
  date: 0 | 1,
  capacityScale = 1,
): Promise<DepartureCrowd> {
  const q = new URLSearchParams({ date: String(date), capacity_scale: String(capacityScale) })
  const res = await fetch(`/api/airport/ICN/departure-crowd?${q}`)
  if (!res.ok) throw new Error(`API ${res.status}`)
  return res.json()
}
