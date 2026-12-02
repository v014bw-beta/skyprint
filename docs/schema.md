# 데이터 모델 — 편 중심 스타 스키마

```
                dim_airline ─┐
dim_time ──── fact_flight (편×일) ──── dim_airport
                │                         │
            user_trip               fact_crowd (공항×구역×시간)
                                     dim_weather (공항×시간)
```

| 테이블 | 키 | 주요 컬럼 |
|---|---|---|
| `fact_flight` | `flight_key` | dep/arr_airport, airline, sched/actual_dep·arr, delay_min, status, gate, seats, pax, aircraft |
| `dim_airline` | `airline_code` | name, type(FSC/LCC) |
| `dim_airport` | `iata` | name, terminal, capacity |
| `dim_time` | `date_hour` | 요일, 시즌, 공휴일 |
| `fact_crowd` | airport·zone·hour | expected_pax, capacity |
| `dim_weather` | airport·hour | visibility, wind, METAR |
| `user_trip` | user_id·flight_key | (편명만 저장, 이름·연락처 미수집) |

## 설계 규칙
1. **편 키 통일**: 운항일자(현지) + 운항 편명 + 출발공항. 코드쉐어는 마스터 편명 기준 1행.
2. **시각은 KST, 원본 보존**: 계획(scheduled)·변경(estimated)·실제(actual)를 섞지 않는다. 지연 = 계획 vs 실제.
3. **스냅샷 이력**: raw에 `collected_at` 붙여 누적 → 하루 끝나면 최종값 1행으로 `fact_flight` 확정.
4. **사전 집계**: 공항×시간 편수, 항공사×월 정시율.

## 정제 체크리스트
- [ ] 결항편은 지연 계산에서 제외, 결항률로 따로 집계
- [ ] 자정 넘김 편(23:50 계획 → 00:20 실제) 날짜 처리
- [ ] 중복 수집 행 제거(편 키 + collected_at 최신값)
- [ ] 화물기는 소비자·혼잡 화면에서 제외
- [ ] 공항 코드 IATA 3자리, 항공사 코드 2자리 매핑표
