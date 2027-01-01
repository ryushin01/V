# AGENTS.md — V (데스크·게이밍 셋업 배치도)

AI 코딩 에이전트(Codex, Claude Code 등)가 이 저장소에서 일할 때 지킬 규칙입니다. 자세한 내용은 `docs/DEVELOPMENT.md`, `docs/accessibility.md`, `docs/catalog.md`, `README.md`에 있고, 구조·연동·배포·운영은 `docs/ARCHITECTURE.md`, `docs/INTEGRATION.md`, `docs/DEPLOYMENT.md`, `docs/RUNBOOK.md`, `docs/DESIGN_SYSTEM.md`, `docs/adr/`, `SECURITY.md`, `ROADMAP.md`에 있습니다.

## 1. 프로젝트 개요

- 책상·모니터·PC·게임기·의자·TV·오디오·콘센트를 실제 cm 크기로 방에 배치하고 겹침·동선·시청 거리·전력을 점검하는 웹 앱입니다. 서버 없이 브라우저 IndexedDB에만 저장하는 포트폴리오 프로젝트입니다.
- 화면 축: 배치도 웹 앱(첫 화면·편집·공유 보기). 로그인 없음.
- 운영: https://v-ryushin01.pages.dev/ (첫 화면의 **예시로 시작하기**).

## 2. 기술 스택과 구조

- Svelte 5(runes mode), SvelteKit 3 + adapter-static, TypeScript, SVG 2D, Scoped CSS, 서비스 워커(PWA), Storybook 10.
- **FSD v2.1.** 층 순서(위→아래): `app` → `pages` → `features` → `entities` → `shared`. 층은 `src/` 바로 아래에 두고(SvelteKit 3에서 `kit.files`·`kit.alias` deprecated), `src/routes`는 페이지를 렌더링만 합니다.
- import 경로는 `package.json`의 `imports`(`#entities/plan` 등)로, 공개 API(`index.ts`)만 연결되므로 건너뛸 수 없습니다. 한 페이지에서만 쓰는 코드는 그 페이지 슬라이스에(편집 세션은 `pages/editor`). `pnpm lint:fsd`(Steiger)로 검사합니다.
- 컴포넌트 옆에 `*.stories.ts`와 테스트를 둡니다. 상태는 class 기반 `$state`·`$derived`, 되돌리기는 `$state.snapshot`·`$state.raw`(`docs/DEVELOPMENT.md`의 'runes 사용 방식').
- 서비스 워커(`src/service-worker/`)는 따로 둔 `tsconfig.json`으로 검사하고 루트 tsconfig·Steiger에서 뺍니다.

## 3. 설치·개발 명령

- Node.js 26(`.nvmrc`), pnpm 12(`packageManager`).

```bash
corepack enable pnpm
pnpm install
pnpm dev   # http://localhost:5173
```

- 환경 변수(이름만, `.env.example`): `VITE_SENTRY_DSN`(있을 때만 Sentry). `pnpm screenshots`는 `BASE_URL`, E2E는 `PORT`·`STORYBOOK_PORT`(기본 4173·6007, 다른 서버와 겹치면 바꿈)를 씁니다.
- 자료 명령: `pnpm fonts`(화면 글자를 바꾼 뒤 한글 글꼴, 원본을 바꾸면 `--all`), `pnpm icons`(설치 아이콘), `pnpm screenshots`(`build`·`preview` 뒤 README 화면과 `static/og-image.jpg`).

## 4. 검사·테스트 명령

| 명령                                | 내용                                                                  |
| ----------------------------------- | --------------------------------------------------------------------- |
| `pnpm format:check` / `pnpm format` | Prettier 검사 / 정리(Markdown 포함)                                   |
| `pnpm lint` / `pnpm lint:css`       | ESLint(eslint-plugin-svelte) / Stylelint(`.css`·`.svelte` 스타일)     |
| `pnpm lint:fsd`                     | Steiger(FSD)                                                          |
| `pnpm check`                        | CI와 같은 검사 전체(`scripts/check.mjs`, 묶음만: `pnpm check static`) |
| `pnpm typecheck`                    | svelte-check + 서비스 워커 타입 검사                                  |
| `pnpm test` / `pnpm test:coverage`  | 단위·컴포넌트(Vitest, Testing Library) / 커버리지 기준선 포함         |
| `pnpm build`                        | 정적 빌드(`build/`, `spa.html`을 `404.html`로 복사)                   |
| `pnpm build-storybook`              | Storybook 빌드                                                        |
| `pnpm test:e2e`                     | E2E(화면 흐름·axe·오프라인·성능·Storybook), 먼저 두 빌드              |
| `pnpm test:visual(:update)`         | 시각 회귀 비교(기준 이미지 다시 만들기), Playwright Docker 이미지     |
| `pnpm size`                         | 전체 JS 135 kB, CSS 42 kB(gzip) 예산(`.size-limit.json`)              |
| `pnpm lhci`                         | 성능 90·접근성 100·권장 95·SEO 90 등(`lighthouserc.json`)             |

- `pnpm check` 묶음: `static`(`format:check`·`lint`·`lint:css`·`lint:fsd`·`typecheck`·`test:coverage`) → `build`(`build`·`build-storybook`) → `e2e`(`test:e2e`) → `perf`(`size`·`lhci`). CI(`.github/workflows/ci.yml`, PR마다 돌고 main 병합 뒤에는 다시 돌지 않음, 문서만 바뀌면 검사 잡을 건너뛰고 `check` 통과)는 같은 묶음을 잡으로 나눠 부르고(static·build 병렬, build 결과물을 e2e 2개·perf가 다시 씀), 커버리지 표를 잡 요약에 쓰며 실패할 때만 리포트·차이 이미지를 7일 보관합니다.
- 커버리지(`vite.config.ts`의 `coverage.thresholds`): 전체는 도입 때 값 아래로 못 내려가고, 로직 계층(`entities/plan`의 analysis·serialize·guards·backup, api의 share-link·plans-db·plan-sync)은 파일마다 80% 이상. 시각 회귀 기준 이미지(`e2e/**/*-snapshots`)는 Linux에서만 비교하며 화면을 바꾸면 `pnpm test:visual:update`(홈 폴더 아래 저장소, Docker 필요)로 다시 만듭니다([개발 가이드의 CI](docs/DEVELOPMENT.md#ci)).
- 오프라인 검사: `e2e/offline.spec.ts`가 localhost 밖 요청을 모두 막고 모든 화면·주요 상태를 처음 방문과 서비스 워커 저장 뒤 다시 방문으로 둘러보며 내용·axe·글꼴·바깥 요청 0건을 봅니다([둘러보는 곳](docs/DEVELOPMENT.md#오프라인과-설치-pwa)). 실행 중 바깥 API·CDN을 새로 부르지 않습니다(쇼핑몰 피드는 `gear-sync`만).
- 커밋 때 husky가 lint-staged로 바뀐 파일에만 ESLint·Stylelint(`--fix`)와 Prettier를 돌립니다(`prepare`가 설치, CI에서는 실패해도 넘어감). 그래도 PR 전에 위 검사를 직접 돌립니다. CI·배포·릴리스 상태는 명령 결과(`gh pr checks`, `gh run list`, 주소 200 확인)로 확인한 뒤에만 말합니다. 훅은 그 전에 gitleaks로 커밋할 변경에 비밀값이 있는지 보고(설치돼 있을 때만, `brew install gitleaks`), CI는 커밋 기록 전체를 봅니다.
- **테스트 원칙: Testing Library.** 구현 세부가 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(`getByRole`)으로 찾습니다. 단위·컴포넌트는 Vitest + Testing Library(`@testing-library/svelte`·`user-event`), 화면 흐름은 Playwright E2E, 접근성은 axe(`@axe-core/playwright`, Storybook addon-a11y)입니다. 스토리는 `e2e/storybook/stories.spec.ts`가 하나씩 열어 axe 위반이 있으면 실패하고 시각 비교도 하며, `e2e/a11y.spec.ts`(키보드·대화상자·좁은 화면)와 `e2e/perf.spec.ts`(물건 300개 방의 프레임·INP)의 범위는 개발 가이드의 CI 절에 있습니다.

## 5. 코드 스타일

- CSS: Stylelint(`.stylelintrc.json`, `stylelint-config-standard` + `stylelint-config-html/svelte`로 `.svelte`의 `<style>`도 검사) — 클래스 이름은 kebab-case(BEM `__`·`--` 허용), `:global` 허용.
- 서식: Prettier(`.prettierrc`, Biome 없음) — 탭 들여쓰기, 작은따옴표, 끝 쉼표 없음, 한 줄 100자, `prettier-plugin-svelte`. Markdown도 Prettier 검사 대상입니다(표 정렬 포함).
- `localStorage`·IndexedDB 읽기·쓰기는 실패해도 화면이 멈추지 않게 감쌉니다. 파일·공유 링크에서 온 값은 `entities/plan/model/guards.ts`로 검사합니다.
- 화면 글자를 바꾸면 `pnpm fonts`를 다시 돌립니다(빠지면 `fonts.test.ts` 실패, `.svelte`도 Svelte 파서로 마크업 글자·문자열만 세고 주석은 세지 않음). 한글 굵기는 500까지만 씁니다.
- 외부 스크립트·이미지를 새로 쓰면 CSP 지시어(`vite.config.ts`의 `csp`)를 함께 고칩니다. `src/app.html`의 인라인 스크립트는 한 블록으로 둡니다.
- 버그를 고치면 고치기 전에 실패하는 테스트를 함께 넣습니다.
- **타입: TypeScript strict**(`tsconfig.json`, `$app/tsconfig` 확장). `any`·`as` 단언·`@ts-ignore`는 피하고, 외부 입력(배치도 파일, 공유 링크, 쇼핑몰 피드)은 `guards.ts` 등으로 검사합니다.
- **접근성: WCAG 2.2·KWCAG 2.2**(`docs/accessibility.md`). 네이티브 요소 우선, 텍스트 대비 4.5:1 이상, 배치·룰러 조작을 포함한 모든 기능 키보드, 초점 표시 유지(`outline: none` 단독 금지), 조작 크기 24px 이상, 입력 레이블과 오류의 `aria-invalid`·`aria-describedby` 연결, 바뀌는 안내는 `shared/ui`의 `LiveMessage`(`role="status"`), 화면마다 고유 제목(`PageMeta`). 자동 검사는 Svelte 컴파일러 접근성 경고(eslint-plugin-svelte `svelte/valid-compile`, `svelte-check`), axe(Playwright E2E, Storybook addon-a11y), Lighthouse 접근성 100점입니다(Svelte라 eslint-plugin-jsx-a11y·eslint-plugin-vuejs-accessibility는 쓰지 않음).

## 6. Git·PR

- **흐름: GitHub Flow.** `main`에 직접 커밋·푸시하지 않습니다(예외: `gear-sync.yml` 워크플로가(작성자 ryushin01) 매일 `chore: 쇼핑몰 제품 동기화`를 `sync/shop-feed`에서 CI 전체로 검사한 뒤 main에 fast-forward로 올림. `main`의 필수 검사는 `check`이고, 봇 커밋은 CI가 돌지 않아 동기화가 통과한 커밋에 같은 이름의 성공 상태를 남김). 최신 `main`에서 브랜치를 만들어 PR로만 병합합니다. PR은 목적 하나로 작게, 본문에 무엇·왜·검사 결과를 적습니다.
- **브랜치 이름:** `feat/…`, `fix/…`, `refactor/…`, `docs/…`, `test/…`, `chore/…`, `release/…`. 이 저장소는 버전을 브랜치 이름에 넣어 왔습니다(예: `feat/v1.3.0-hud-redesign`, `fix/v1.1.1-logo-border`).
- **커밋 메시지: Conventional Commits.** `<타입>: <한국어 요약>`, 타입은 `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `style`, `chore`, `ci`, `build`. 호환이 깨지면 본문에 `BREAKING CHANGE:`. 실제 예: `feat: 디자인을 My First Gear 쇼핑몰의 HUD 개편에 맞춤, 1.3.0`, `fix: 첫 화면 헤더 로고의 회색 테두리 없앰`.
  - 표준과 다른 점: 버전은 커밋 제목 끝에 `, x.y.z`로 붙이거나(표준은 `(x.y.z)`), PR 제목 앞에 `1.3.0: …`·`feat: 1.1.0 — …`처럼 붙여 왔습니다. 새 PR은 표준 `(x.y.z)`를 써도 됩니다.
- **기여자는 ryushin01만 남깁니다(2026-11-21 사용자 결정).** 커밋 작성자는 늘 `ryushin0 <141554987+ryushin01@users.noreply.github.com>`입니다. 이 저장소는 백엔드 코드가 없으므로 `Co-Authored-By` 줄을 넣지 않습니다(백엔드 저장소만 `Co-Authored-By: <실제로 작업한 모델> <noreply@anthropic.com>`(모델 이름은 고정하지 않고 그 커밋을 만든 모델로 적음, 예: `Claude Fable 5.2`)). PR 본문 끝에는 `🤖 Generated with [Claude Code](https://claude.com/claude-code)`를 적습니다.
  - GitHub Actions가 커밋하는 워크플로는 작성자를 ryushin01로 설정합니다(`github-actions[bot]` 금지): `gear-sync.yml`의 `git config user.name/user.email`.
  - Dependabot PR은 그대로 병합하지 않고, 같은 변경을 ryushin01 커밋으로 다시 만들어 PR로 병합합니다(주 버전은 변경 내역 확인).
- **버전: Semantic Versioning.** 호환이 깨지면 주, 기능 추가는 부, 버그 수정·작은 개선은 수. `package.json`의 `version`, README 버전 배지(`version-x.y.z`), `CHANGELOG.md`를 한 번에 맞춥니다. 문서만 바뀐 PR은 보통 버전을 올리지 않습니다.
- **변경 기록: Keep a Changelog.** `CHANGELOG.md`에 최신 버전을 위에 `## x.y.z - YYYY-MM-DD`로 적습니다. 표준과 다른 점: 추가·변경·수정·제거 소제목 대신 요약 한 문단과 목록으로 적고, `[Unreleased]` 절은 쓰지 않습니다.
- 병합은 **merge commit**(`Merge pull request #번호 …`, 표준 squash가 아닌 이 저장소 관례). **CI가 통과하면 바로 병합**하고 CodeRabbit 리뷰는 기다리지 않습니다(이미 달린 맞는 지적은 반영).
- 공개 저장소라 Actions가 돕니다. Actions가 막히면 CI와 같은 검사를 로컬에서 돌려 대신합니다.

## 7. 배포·릴리스

- Cloudflare Pages 프로젝트 `v-ryushin01`(정적 결과물 `build/`, 2026-12-06 Vercel에서 옮김). **main만 배포**합니다: `.github/workflows/deploy.yml`이 `pnpm build` 뒤 `wrangler pages deploy`(시크릿 `CLOUDFLARE_API_TOKEN`·`CLOUDFLARE_ACCOUNT_ID`). 매일 동기화(`gear-sync.yml`)는 커밋했을 때 배포 워크플로를 직접 부릅니다.
- 응답 헤더는 `static/_headers`, 주소 규칙은 `static/_redirects`(`/plans/*` → `spa.html`)에 둡니다. `/shared`는 `shared.html`이, 없는 주소는 `404.html`이 그대로 나갑니다.
- 데모 모드: 별도 플래그 없이 늘 브라우저 저장소만 씁니다. 금액은 가상 데이터입니다.
- `gear-sync.yml`: 매일 03:50(KST) My-First-Gear 쇼핑몰 피드(`/feed/gear.json`)를 받아 없는 제품을 카탈로그에 들이고, 바뀌면 `pnpm fonts`·`typecheck`·`test` 뒤 `sync/shop-feed`에 커밋하고 CI 전체(`ci.yml`)를 통과하면 main에 올립니다(→ 운영 배포).
- 배포 워크플로의 마지막 단계가 운영 빌드 버전과 첫 화면·편집·공유(200)·없는 주소(404)를 자동으로 확인합니다. 손으로 올렸으면 같은 주소를 직접 확인합니다.
- 릴리스: 병합 뒤 태그 `vX.Y.Z`, 제목 `vX.Y.Z`, 대상은 병합 커밋 전체 SHA, 본문은 CHANGELOG의 해당 절. 그 뒤 백업 `bash ~/Documents/Archive/Backup/backup.sh`.
- 보관함 계획 문서: `~/Documents/Obsidian Vault/01_Projects/V/V v1.0.0 고도화 계획.md`. 진행 기록을 날짜와 함께 남깁니다.
- 소개가 크게 바뀌면 프로필 저장소 `ryushin01/ryushin01` README 프로젝트 표(내용·기술·확인 칸)를 고칩니다. 버전 숫자는 Actions가 자동으로 고칩니다.

## 8. 보안·주의사항

- 비밀값·`.env`(`.env.local` 포함)를 커밋하지 않습니다. 유료 API 키를 쓰지 않습니다.
- **먼저 묻기:** 새 런타임 의존성 추가, 빌드·배포 설정(`vite.config.ts`, `static/_headers`·`_redirects`, 워크플로) 변경.
- **절대 금지:** 비밀값을 `VITE_*` 변수에 넣기(`VITE_SENTRY_DSN`처럼 공개돼도 되는 값만), `.env` 커밋, `eslint-disable`·`--no-verify`로 검사 우회, `main` 직접 푸시(`gear-sync.yml` 제외).
- 보안 헤더(`static/_headers`)와 해시 방식 CSP를 유지합니다. E2E가 `securitypolicyviolation`이 없는지 확인합니다.
- Sentry에는 오류 내용만 보내고 사용자 정보·쿠키·쿼리·브레드크럼은 모으지 않습니다.
- 운영 주소가 바뀌면 `shared/config`의 `SITE.url`, `static/robots.txt`, `static/sitemap.xml`을 함께 고칩니다.
- 쇼핑몰에서 판매를 마친 제품도 카탈로그에 남깁니다(이미 놓은 배치도가 열리도록). `src/entities/plan/model/sync/shop-feed.ts`는 동기화 스크립트가 만드는 파일입니다.
- 제품 치수·전력은 공개 자료를 우선 쓰고, 확인하지 못한 값은 추정값으로 표시하며 출처를 `docs/catalog.md`에 적습니다. 아이콘·글꼴을 새로 넣으면 README 출처 표에 저작자·라이선스·원본을 적습니다(블랙레터 V 아이콘은 Flaticon 저작자 표기 조건).

## 9. 공통 규칙

규칙은 3계층입니다. 1층 전역(`~/.claude/CLAUDE.md`, OpenCode는 `~/.config/opencode/AGENTS.md`로 같은 파일) → 2층 ryushin01 공통(`~/Documents/GitHub/CLAUDE.md`, Claude Code만 읽음) → 3층 이 파일. 충돌하면 이 파일이 우선합니다. 2층을 읽지 못하는 도구를 위해 핵심을 아래에 요약합니다.

- 답변·커밋·PR·문서·코드 주석은 한국어로 씁니다.
- 묻지 않고 끝까지 진행하고 결과를 한 번에 보고합니다. 비용이 드는 일, 새 비밀값, 디자인 결정, 되돌리기 어려운 일, 다른 조직 저장소에 공개로 글 올리기는 진행 전에 보고하고 결정을 받습니다.
- 사용자의 진행 중인 작업(커밋하지 않은 변경, 원격에 없는 브랜치)을 건드리지 말고 `git worktree add /tmp/<이름> -b <브랜치> origin/main`에서 작업한 뒤 worktree를 지웁니다.
- 다른 세션에 공지할 때는 Paseo ryushin01 그룹 세션에만 보냅니다.

## 10. 결정·WBS

- 질문·답·결정 전문은 [`docs/DECISIONS.md`](docs/DECISIONS.md)에 남기고, 핵심 결정만 아래에 한 줄로 더합니다.
- 작업 분해는 파트별 [`docs/wbs/`](docs/wbs/README.md)에 씁니다.

### 결정

- 아직 없음
