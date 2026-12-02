# collector

공공데이터포털 API를 주기적으로 호출해 원본을 `data/raw/`에 쌓는다.

- 운항 현황 상세: 10분 주기 (값이 계속 바뀌므로 매 수집마다 `collected_at` 부착)
- 승객예고-출·입국장별: 1일 1~2회
- 키는 환경변수 `DATA_GO_KR_KEY`로만 읽는다. 코드에 직접 쓰지 않는다.
- 파일명: `raw/flights_YYYYMMDD_HHMM.parquet`

**로드맵 0단계: 가능한 한 빨리 가동해야 정시율 이력이 쌓인다.**
