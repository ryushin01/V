# 아키텍처

## 시스템 개요

서버가 없는 정적 웹 앱입니다. SvelteKit 3 + `adapter-static`이 `build/`를 만들고(Cloudflare Pages 배포), 브라우저에서 Svelte 5(runes)가 SVG 2D 편집기를 그립니다. 배치도는 IndexedDB에만 저장합니다.

| 주소          | 화면                                          |
| ------------- | --------------------------------------------- |
| `/`           | 첫 화면(배치도 목록·예시로 시작하기·카탈로그) |
| `/plans/<id>` | 편집(`spa.html`로 응답)                       |
| `/shared`     | 공유 보기(`shared.html`)                      |
| 없는 주소     | 오류 화면(`404.html`을 404 상태로 응답)       |

`src/routes`는 페이지를 렌더링만 하고 코드는 FSD 계층에 있습니다.

## 계층(FSD v2.1)

`app` → `pages` → `features` → `entities` → `shared` 순서이고 Steiger(`pnpm lint:fsd`)가 검사합니다. 경로는 `package.json`의 `imports`(`#entities/plan` 등)로 지정해 공개 API(`index.ts`)만 연결합니다.

- `pages`: `home`, `editor`(편집 세션), `shared`, `error`
- `features`: `toggle-theme`, `toggle-xray`
- `entities/plan`: 배치도 모델(`model`: 점검 `analysis.ts`, 직렬화 `serialize.ts`, 검증 `guards.ts`, 백업 `backup.ts`, 카탈로그 `catalog*.ts`, 내 제품 `custom*.ts`, 쇼핑몰 동기화 `sync/`), 저장(`api`: `plans-db.ts`, `plan-sync.ts`, `share-link.ts`), 그림(`ui`)
- `shared`: `ui`(Button, Dialog, LiveMessage, NumberField, PageMeta, Ruler, Select …), `lib`, `config`

서비스 워커(`src/service-worker/`)는 따로 둔 `tsconfig.json`으로 검사하고 루트 tsconfig·Steiger에서 뺍니다.

## 상태와 저장

- 상태는 class 기반 `$state`·`$derived`, 되돌리기는 `$state.snapshot`·`$state.raw`입니다.
- 배치도는 IndexedDB(`plans-db.ts`), 내 제품은 `custom-products` 저장소에 두고, 같은 브라우저의 여러 탭은 `BroadcastChannel('v-plans')`로 맞춥니다([개발 가이드](development.md#여러-탭)).
- 공유 링크는 서버 없이 링크 안에 배치도를 담습니다. 전체 백업·복원과 JSON 내보내기·불러오기도 서버를 거치지 않습니다([시퀀스 다이어그램](sequence-diagrams.md)).

## 외부 연결

실행 중 부르는 바깥 주소는 없습니다. 쇼핑몰 제품은 `gear-sync.yml`이 받아 둔 스냅샷(`shop-feed.ts`)을 쓰고, Sentry는 `VITE_SENTRY_DSN`이 있을 때만 씁니다. 자세히는 [INTEGRATION.md](INTEGRATION.md).

## 배포 구조

Cloudflare Pages 프로젝트 `v-ryushin01`에 정적 결과물을 `main` 병합 때만 배포합니다. 자세히는 [DEPLOYMENT.md](DEPLOYMENT.md).

## 결정 기록

- [ADR-001: Svelte 5 + SvelteKit 정적 빌드, 서버 없는 IndexedDB 저장](adr/001-sveltekit-static-indexeddb.md)
