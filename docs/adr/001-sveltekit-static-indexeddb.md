# ADR-001: Svelte 5 + SvelteKit 정적 빌드, 서버 없는 IndexedDB 저장

- 상태: 채택
- 날짜: 2026-11-08(0.1.0 첫 버전 기준)

## 1. 배경

책상·모니터·PC 같은 물건을 실제 cm 크기로 방에 배치하고 겹침·동선·시청 거리·전력을 바로 점검하는 편집기를 포트폴리오로 공개해야 합니다. 로그인·서버·유료 API 없이 쓸 수 있어야 하고, 오프라인에서도 만들고 고칠 수 있어야 합니다.

## 2. 검토한 대안

- 서버·DB에 배치도를 저장하는 구조
- 라우터·상태 라이브러리를 따로 붙인 SPA

## 3. 결정

- Svelte 5(runes)와 SvelteKit 3 + `adapter-static`으로 정적 결과물(`build/`)을 만들고 Vercel에 배포합니다(2026-12-06부터 Cloudflare Pages, 주소 규칙은 `static/_redirects`). 편집·공유 주소는 `spa.html`로, 없는 주소는 `404.html`로 응답합니다.
- 배치도·내 제품은 브라우저 IndexedDB에만 저장하고, 공유는 서버 없이 링크 안에 담습니다.
- 서비스 워커로 앱 파일을 저장해 오프라인에서도 동작합니다(PWA).
- FSD v2.1을 Steiger로 검사하고, 상태는 class 기반 `$state`·`$derived`를 씁니다.

## 4. 선택 이유

- 서버가 없으면 비용·비밀값·개인정보 걱정이 없고, 배치도는 어차피 한 사람이 한 브라우저에서 만듭니다([시퀀스 다이어그램](../sequence-diagrams.md)).
- SvelteKit 정적 빌드가 미리 그린 첫 화면과 서비스 워커를 한 도구로 제공하고, runes가 편집 상태(되돌리기 `$state.snapshot`·`$state.raw`)를 단순하게 만듭니다([개발 가이드](../DEVELOPMENT.md#runes-사용-방식)).

## 5. 트레이드오프

- 브라우저 저장소를 지우면 배치도가 사라지므로 JSON 내보내기와 전체 백업·복원을 제공합니다.
- 기기 간 자동 동기화가 없습니다. 같은 브라우저의 여러 탭만 `BroadcastChannel`로 맞춥니다.
- Vercel이 Svelte를 감지하면 없는 주소에 `index.html`을 내려 주므로 `rewrites` 대신 끝에 404를 명시한 `routes`를 써야 하고, 이때 `headers`를 함께 쓸 수 없어 응답 헤더도 `continue: true` 경로로 붙입니다([개발 가이드](../DEVELOPMENT.md#배포)).
