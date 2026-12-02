# 기여 규칙

## 브랜치
`main`에는 직접 푸시할 수 없습니다. 브랜치를 만들어 PR로 머지합니다.

형식: `<역할>/<기능>` — 기능은 영문 소문자·숫자·`-`

| 역할 | 접두어 | 예시 |
|---|---|---|
| 항공사 | `airline/` | `airline/otp-trend-chart` |
| 공항 | `airport/` | `airport/crowd-heatmap` |
| 소비자 | `consumer/` | `consumer/leave-home-timeline` |

규칙에 맞지 않는 브랜치는 PR에서 `branch-name` 검사가 실패해 머지할 수 없습니다.

## PR
- 리뷰 승인 1명 이상 필요 (새 커밋을 올리면 기존 승인은 무효)
- 리뷰 코멘트가 모두 해결되어야 머지 가능
- `main` 강제 푸시·삭제 금지
