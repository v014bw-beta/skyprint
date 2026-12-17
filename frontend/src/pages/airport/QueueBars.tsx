import ReactECharts from 'echarts-for-react'
import type { Hall, HallHour } from '../../api/airport'
import { GRID, HIGHLIGHT, INK, INK_MUTED } from './theme'

// 두 계열 색 — validate_palette.js 통과(CVD ΔE 17.3). 앰버는 대비가 낮아 값 라벨 필수.
const PAX_COLOR = '#00876c'
const WAIT_COLOR = '#e0a11b'

interface Props {
  halls: Hall[]
  atHour: Map<string, HallHour>
  selectedHall: string | null
  onSelectHall: (id: string | null) => void
}

const niceMax = (v: number) => {
  const step = 10 ** Math.floor(Math.log10(v))
  return Math.ceil(v / step) * step
}

export default function QueueBars({ halls, atHour, selectedHall, onSelectHall }: Props) {
  const rows = halls.map((h) => ({ hall: h, d: atHour.get(h.id) }))
  const sel = (id: string) => id === selectedHall
  const bar = (v: number, id: string, color: string) => ({
    value: v,
    itemStyle: {
      color,
      borderRadius: [4, 4, 0, 0],
      borderColor: sel(id) ? HIGHLIGHT : 'transparent',
      borderWidth: sel(id) ? 2 : 0,
    },
  })
  const maxPax = Math.max(10, ...rows.map((r) => r.d?.queue_pax ?? 0))
  const maxWait = Math.max(5, ...rows.map((r) => r.d?.wait_min ?? 0))

  const axis = (name: string, max: number, color: string, unit: string) => ({
    type: 'value',
    name,
    min: 0,
    max: niceMax(max * 1.15),
    splitNumber: 5,
    nameTextStyle: { color: INK, fontWeight: 600 },
    axisLine: { show: true, lineStyle: { color } },
    splitLine: { lineStyle: { color: GRID } },
    axisLabel: { color: INK_MUTED, formatter: `{value}${unit}` },
  })

  const option = {
    animation: false,
    legend: { top: 0, left: 'center', textStyle: { color: INK }, itemWidth: 12, itemHeight: 12 },
    grid: { left: 56, right: 56, top: 52, bottom: 28 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (ps: { dataIndex: number }[]) => {
        const { hall, d } = rows[ps[0].dataIndex]
        return [
          `<b>${hall.name}</b>`,
          `대기인원 <b>${(d?.queue_pax ?? 0).toLocaleString()}</b>명`,
          `예상 대기 <b>${Math.round(d?.wait_min ?? 0)}</b>분`,
          `예상 승객 ${(d?.expected_pax ?? 0).toLocaleString()}명 · 혼잡지수 ${(d?.congestion_index ?? 0).toFixed(2)}`,
        ].join('<br/>')
      },
    },
    xAxis: {
      type: 'category',
      data: halls.map((h) => h.id),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: GRID } },
      axisLabel: {
        color: INK,
        interval: 0,
        formatter: (id: string) => {
          const name = (halls.find((h) => h.id === id)?.name ?? id).replace(/^T\d /, '')
          return sel(id) ? `{sel|${name}}` : name
        },
        rich: { sel: { color: HIGHLIGHT, fontWeight: 700 } },
      },
    },
    yAxis: [
      axis('대기인원(명)', maxPax, PAX_COLOR, ''),
      { ...axis('예상 대기(분)', maxWait, WAIT_COLOR, ''), splitLine: { show: false } },
    ],
    series: [
      {
        name: '대기인원(명)',
        type: 'bar',
        yAxisIndex: 0,
        barWidth: 18,
        barGap: '15%',
        itemStyle: { color: PAX_COLOR },
        data: rows.map((r) => bar(r.d?.queue_pax ?? 0, r.hall.id, PAX_COLOR)),
        label: { show: true, position: 'top', color: INK, formatter: (p: { value: number }) => `${p.value.toLocaleString()}명` },
      },
      {
        name: '예상 대기(분)',
        type: 'bar',
        yAxisIndex: 1,
        barWidth: 18,
        itemStyle: { color: WAIT_COLOR },
        data: rows.map((r) => bar(Math.round(r.d?.wait_min ?? 0), r.hall.id, WAIT_COLOR)),
        label: { show: true, position: 'top', color: INK, formatter: (p: { value: number }) => `${p.value}분` },
      },
    ],
  }

  return (
    <ReactECharts
      option={option}
      notMerge
      style={{ height: '100%', width: '100%' }}
      onEvents={{
        click: (p: { dataIndex: number }) => {
          const id = halls[p.dataIndex]?.id
          if (id) onSelectHall(sel(id) ? null : id)
        },
      }}
    />
  )
}
