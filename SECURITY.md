# 보안 정책

## 지원 범위

V는 서버·로그인이 없고 배치도를 사용자 브라우저(IndexedDB)에만 저장하는 포트폴리오 프로젝트입니다. 보안 수정은 `main`의 최신 버전에만 합니다.

## 취약점 제보

- 저장소 Security 탭 → Report a vulnerability(비공개 제보)로 알려 주세요. 공개 이슈에 취약점 내용을 쓰지 마세요.
- 제보에는 영향 범위, 재현 순서, 확인한 버전(`package.json`의 `version`)을 포함해 주세요.

## 비밀값

- 비밀값과 `.env`(`.env.local` 포함)는 커밋하지 않습니다.
- 환경 변수는 `VITE_SENTRY_DSN`(공개돼도 되는 수집 주소, 있을 때만 Sentry)뿐입니다. 비밀값을 `VITE_*` 변수에 넣지 않습니다(클라이언트 번들에 들어갑니다).
- 쇼핑몰 피드 동기화(`gear-sync.yml`)는 공개 주소를 읽으므로 비밀값이 없고, 워크플로 권한은 `contents: write`와 `statuses: write`(필수 검사 `check` 상태 남기기)뿐입니다.

## 입력 검사

- 파일(JSON 내보내기·백업), 공유 링크, 쇼핑몰 피드에서 온 값은 `entities/plan/model/guards.ts` 등으로 검사한 뒤 씁니다. 배치도 불러오기는 크기 한도와 실패를 처리합니다(`shared/lib/file`).
- 쇼핑몰 피드는 정해 둔 필드만 골라 검사하고 하나라도 어긋나면 파일을 바꾸지 않고 실패합니다(`scripts/sync-shop-feed.mjs`).
- `localStorage`·IndexedDB 읽기·쓰기는 실패해도 화면이 멈추지 않게 감쌉니다.

## 보안 헤더와 CSP

- `static/_headers`(Cloudflare Pages)로 모든 응답에 `Content-Security-Policy: frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`(카메라·마이크·위치·결제 등 끔), `Cross-Origin-Opener-Policy: same-origin`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`(HTTPS만 사용, `preload`는 되돌리기 어려워 넣지 않음)을 붙입니다.
- `vite.config.ts`의 `csp`(해시 방식)가 각 페이지에 `<meta http-equiv="content-security-policy">`를 넣습니다. 스크립트는 같은 출처와 해시만, 연결은 같은 출처(와 `VITE_SENTRY_DSN`의 수집 주소)만 허용합니다. `src/app.html`의 인라인 스크립트는 한 블록으로 둡니다.
- E2E가 `securitypolicyviolation`이 없는지 확인합니다. 외부 스크립트·이미지를 새로 쓰면 지시어를 함께 고칩니다([개발 가이드](docs/DEVELOPMENT.md#보안-csp)).

## 개인정보

Sentry에는 오류 내용만 보내고 사용자 정보·쿠키·쿼리·브레드크럼은 모으지 않습니다. 배치도·내 제품은 서버로 보내지 않으며, 공유 링크는 서버 없이 링크 안에 담깁니다([시퀀스 다이어그램](docs/sequence-diagrams.md)).

## 의존성

- Dependabot이 의존성 PR을 열고(`.github/dependabot.yml`), 그대로 병합하지 않고 같은 변경을 ryushin01 커밋으로 다시 만들어 병합합니다.
- 하위 의존성 보안 경고는 `pnpm-workspace.yaml`의 `overrides`로 고친 버전에 맞춥니다.
