"""인천공항 승객예고-출·입국장별 API 수집·정규화.

순서: 라이브 호출 → 실패 시 data/raw 최신 스냅샷 → 그것도 없으면 샘플 fixture.
"""
import json
import os
from datetime import datetime
from zoneinfo import ZoneInfo

import httpx

from config import (
    HALLS,
    PASSENGER_NOTICE_BASE,
    PASSENGER_NOTICE_OPERATION,
    RAW_DIR,
    SAMPLE_FILE,
)

KST = ZoneInfo("Asia/Seoul")


def _extract_items(payload: dict) -> list[dict]:
    body = payload.get("response", {}).get("body", {})
    items = body.get("items", [])
    if isinstance(items, dict):  # {"item": [...]} 형태 대응
        items = items.get("item", [])
    if isinstance(items, dict):
        items = [items]
    return items


def _to_int(v) -> int:
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return 0


def normalize(items: list[dict]) -> list[dict]:
    """API 행(시간대) → [{hall_id, hour, expected_pax}]. '합계' 행은 버린다."""
    rows = []
    for it in items:
        atime = str(it.get("atime", ""))
        head = atime.split("_")[0]
        if not head.isdigit():
            continue
        hour = int(head)
        if not 0 <= hour <= 23:
            continue
        for hall in HALLS:
            rows.append(
                {
                    "hall_id": hall.id,
                    "hour": hour,
                    "expected_pax": _to_int(it.get(hall.api_field)),
                }
            )
    return rows


def _fetch_live(selectdate: int) -> dict:
    if not PASSENGER_NOTICE_OPERATION:
        raise RuntimeError("API 기능 경로 미확인 — config.PASSENGER_NOTICE_OPERATION")
    key = os.environ.get("DATA_GO_KR_KEY", "").strip()
    if not key:
        raise RuntimeError("DATA_GO_KR_KEY 가 비어 있음")
    resp = httpx.get(
        PASSENGER_NOTICE_BASE + PASSENGER_NOTICE_OPERATION,
        params={
            "serviceKey": key,
            "selectdate": selectdate,
            "type": "json",
            "numOfRows": 100,
            "pageNo": 1,
        },
        timeout=10,
    )
    resp.raise_for_status()
    payload = resp.json()
    code = payload.get("response", {}).get("header", {}).get("resultCode")
    if code not in (None, "00"):
        raise RuntimeError(f"API resultCode={code}")
    return payload


def _save_raw(payload: dict, selectdate: int) -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    now = datetime.now(KST)
    path = RAW_DIR / f"d{selectdate}_{now:%Y%m%dT%H%M%S}.json"
    path.write_text(
        json.dumps(
            {"collected_at": now.isoformat(), "selectdate": selectdate, "payload": payload},
            ensure_ascii=False,
        )
    )


def _latest_snapshot(selectdate: int) -> dict | None:
    if not RAW_DIR.exists():
        return None
    files = sorted(RAW_DIR.glob(f"d{selectdate}_*.json"))
    if not files:
        return None
    return json.loads(files[-1].read_text())


def load(selectdate: int = 0) -> dict:
    """{source, collected_at, rows}. source ∈ live | snapshot | sample."""
    try:
        payload = _fetch_live(selectdate)
        rows = normalize(_extract_items(payload))
        if not rows:
            raise RuntimeError("빈 응답")
        _save_raw(payload, selectdate)
        return {
            "source": "live",
            "collected_at": datetime.now(KST).isoformat(),
            "rows": rows,
            "error": None,
        }
    except Exception as e:  # noqa: BLE001 — 시연 안정성: 어떤 실패든 폴백
        err = str(e)

    snap = _latest_snapshot(selectdate)
    if snap:
        return {
            "source": "snapshot",
            "collected_at": snap["collected_at"],
            "rows": normalize(_extract_items(snap["payload"])),
            "error": err,
        }

    sample = json.loads(SAMPLE_FILE.read_text())
    return {
        "source": "sample",
        "collected_at": None,
        "rows": normalize(_extract_items(sample)),
        "error": err,
    }
