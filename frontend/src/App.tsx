import AirportPage from './pages/airport/AirportPage'
import AirportOverview from './pages/airport/overview/AirportOverview'

// 라우팅은 최소로: 공항 팀 화면만. 항공사·소비자 화면은 각 팀이 추가.
// 기본은 공항 개요(3D), ?view=crowd 는 이전 출국장 혼잡도 대시보드.
export default function App() {
  const view = new URLSearchParams(location.search).get('view')
  return view === 'crowd' ? <AirportPage /> : <AirportOverview />
}
