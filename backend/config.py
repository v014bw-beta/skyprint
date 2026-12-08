"""공항 화면 설정 — 출국장 목록과 가정 처리량.

출처: 인천국제공항공사 '승객예고-출·입국장별' (data.go.kr/data/15095066)
- 데이터셋 설명상 T1 출국장은 1~6번이 각각 제공된다.
- ⚠ 기능 경로(operation)와 응답 필드명은 활용가이드로 아직 확인하지 못했다.
  확인 전까지 PASSENGER_NOTICE_OPERATION 은 비워 두고(라이브 호출 안 함),
  아래 api_field 는 샘플 fixture 용 임시 이름이다. 확인되면 이 파일만 고친다.
"""
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw" / "passenger_notice"
SAMPLE_FILE = Path(__file__).resolve().parent / "fixtures" / "passenger_notice_sample.json"

PASSENGER_NOTICE_BASE = "https://apis.data.go.kr/B551177/passgrAnncmt"
PASSENGER_NOTICE_OPERATION = ""  # TODO: 활용가이드의 기능 경로 (예: "/get...")
FIELDS_CONFIRMED = False


@dataclass(frozen=True)
class Hall:
    id: str
    terminal: str
    name: str
    api_field: str
    capacity_per_hour: int  # 가정값 — 공식 처리량 아님


# 순서 = 화면(표·막대·도면) 순서. capacity 는 가정값.
HALLS: list[Hall] = [
    *(Hall(f"T1-DG{n}", "T1", f"T1 출국장 {n}", f"t1dg{n}", 900) for n in range(1, 7)),
    Hall("T2-DG1", "T2", "T2 출국장 1", "t2dg1", 1200),
    Hall("T2-DG2", "T2", "T2 출국장 2", "t2dg2", 1200),
]
