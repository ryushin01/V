# 외부 연동

V는 실행 중에 바깥 API·CDN·분석 도구를 부르지 않습니다. 아래 연동만 있고, `.env` 없이 받아서 실행해도 모든 화면이 뜹니다.

## My-First-Gear 쇼핑몰 제품 목록

| 항목      | 내용                                                                                                             |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| 원본      | `https://my-first-gear-ryushin01.ryushin01.workers.dev/feed/gear.json`(환경 변수 `SHOP_FEED_URL`로 바꿀 수 있음) |
| 받는 곳   | 실행 중이 아니라 `scripts/sync-shop-feed.mjs`가 받아 `src/entities/plan/model/sync/shop-feed.ts`로 저장          |
| 자동 실행 | `.github/workflows/gear-sync.yml`: 매일 03:50(KST) 또는 수동. 작성자는 ryushin01, 비밀값 없음                    |
| 반영      | V에 없는 제품만 카탈로그 항목으로 만듭니다(`from-shop.ts`). 판매를 마친 제품도 남겨 이미 놓은 배치도가 열립니다  |

- 받은 값은 정해 둔 필드만 골라 검사하고, 하나라도 어긋나면 파일을 바꾸지 않고 실패합니다. 배치도에 놓을 수 없는 상품(CPU, 자동차 등)은 저장하지 않습니다(`PLACEABLE` 카테고리만).
- 바뀐 게 있으면 `pnpm fonts`(새 한글 글꼴 조각)·`pnpm typecheck`·`pnpm test`를 거쳐 `main`에 `chore: 쇼핑몰 제품 동기화`로 올리고, 그러면 배포 워크플로가 Cloudflare Pages 운영에 배포합니다.
- 받기에 실패하면 스냅샷을 그대로 둡니다. 로컬에서는 `node scripts/sync-shop-feed.mjs --from 파일.json`으로 파일에서 읽을 수 있습니다.

## V가 쇼핑몰에 내주는 목록

`src/routes/feed/gear.json/+server.ts`가 V의 실제 모델 목록(`MODEL_ENTRIES`)을 빌드할 때 `build/feed/gear.json`으로 만듭니다(`prerender`). My-First-Gear 쇼핑몰이 이것을 매일 가져갑니다. 서버 코드가 아니라 빌드 때 만들어지는 정적 JSON입니다.

## Sentry(선택)

`VITE_SENTRY_DSN`이 있으면 처리하지 못한 오류와 나쁜 Web Vitals를 Sentry로 보냅니다. 페이지를 다 받은 뒤(`load`) 브라우저가 한가할 때 받고, 오류 내용만 보내며 사용자 정보·쿠키·쿼리·브레드크럼은 모으지 않습니다. 값이 없으면 Sentry를 부르지 않습니다. CSP의 연결 지시어에는 이 수집 주소만 더합니다([SECURITY.md](../SECURITY.md#보안-헤더와-csp)).
