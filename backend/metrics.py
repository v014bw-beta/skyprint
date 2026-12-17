"""지표 정의의 유일한 출처 (docs/metrics.md 와 동일하게 유지)."""
from collections.abc import Sequence


def congestion_index(expected_pax: float, capacity: float) -> float:
    """혼잡지수 = 예상 승객 ÷ 처리 용량. 1.0 초과 = 병목."""
    if capacity <= 0:
        return 0.0
    return expected_pax / capacity


def queue_and_wait(
    expected_pax: Sequence[float], capacity: float
) -> list[tuple[float, float]]:
    """시간대별 (대기인원, 예상 대기분).

    대기인원[h] = max(0, 대기인원[h-1] + 예상 승객[h] − 처리량)  — 초과 승객이 누적
    예상 대기[h] = 대기인원[h] ÷ 처리량 × 60
    """
    out: list[tuple[float, float]] = []
    queue = 0.0
    for pax in expected_pax:
        queue = max(0.0, queue + pax - capacity)
        wait = queue / capacity * 60 if capacity > 0 else 0.0
        out.append((queue, wait))
    return out
