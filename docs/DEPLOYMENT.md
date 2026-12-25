# 배포

라우팅·응답 헤더·CSP의 상세 설명은 [개발 가이드의 배포](DEVELOPMENT.md#배포)와 [보안(CSP)](DEVELOPMENT.md#보안-csp)에 있습니다. 이 문서는 환경, 점검 목록, 되돌리기만 다룹니다.

## 환경

| 환경     | 주소                                                                     | 배포 방식                                                                                                                    |
| -------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| 운영     | https://v-ryushin01.pages.dev/                                           | Cloudflare Pages 프로젝트 `v-ryushin01`, 정적 결과물 `build/`. `main`만 배포(`deploy.yml`)                                   |
| 미리보기 | 없음                                                                     | PR에서는 CI 검사만 돎. 꼭 필요하면 이 Mac에서 `npx wrangler pages deploy build --project-name v-ryushin01 --branch <브랜치>` |
| 로컬     | http://localhost:5173(`pnpm dev`), http://localhost:4173(`pnpm preview`) | -                                                                                                                            |

- 빌드는 `pnpm build`(`vite build && cp build/spa.html build/404.html`), 결과 폴더는 `build/`입니다. 응답 헤더는 `static/_headers`, 주소 규칙은 `static/_redirects`입니다.
- 환경 변수는 `VITE_SENTRY_DSN`(선택, 공개돼도 되는 값)뿐입니다. 비밀값은 없습니다.
- `main` 푸시에는 Ignored Build Step이 없어 문서만 바꿔도 병합하면 배포됩니다. `gear-sync.yml`이 매일 03:50(KST)에 제품이 바뀌었을 때 CI 전체를 통과한 동기화 커밋을 `main`에 올리고 배포 워크플로를 부르므로 그때도 배포됩니다([INTEGRATION.md](INTEGRATION.md)).
- 2026-12-06 Vercel(Hobby) 팀이 무료 사용량 초과로 멈춰 Cloudflare Pages로 옮겼습니다. Actions가 막히면 이 Mac에서 `pnpm build && npx wrangler pages deploy build --project-name v-ryushin01 --branch main`으로 올립니다.

## 배포 전 점검

- [ ] `pnpm check`를 통과했습니다(CI도 같은 묶음으로 돌고 PR이 통과해야 병합).
- [ ] 외부 스크립트·이미지를 새로 썼다면 CSP(`vite.config.ts`의 `csp`)를 고쳤습니다.
- [ ] 운영 주소가 바뀌었다면 `shared/config`의 `SITE.url`, `static/robots.txt`, `static/sitemap.xml`을 함께 고쳤습니다.
- [ ] 버전·`CHANGELOG.md`·README 배지가 맞습니다.

## 배포 뒤 확인

- 운영 주소의 첫 화면, `/plans/<id>`(편집), `/shared`(공유), 없는 주소(404 상태의 오류 화면)가 기대대로인지 확인합니다.
- 배포가 READY인지 병합 커밋 기준으로 확인합니다(`gh run list -w deploy.yml`, Cloudflare Pages 배포 목록).
- 배포 워크플로의 마지막 단계 **운영 주소 확인**이 방금 올린 빌드 버전(`/_app/version.json`)이 운영에 나가는지와 첫 화면·`/plans/<id>`·`/shared`·`manifest.webmanifest`·`service-worker.js`(200), 없는 주소(404)를 자동으로 봅니다. 어긋나면 워크플로가 실패하므로 [되돌리기](#되돌리기)를 따릅니다.

## 되돌리기

1. Cloudflare 대시보드(Workers & Pages → `v-ryushin01` → Deployments)에서 직전 정상 배포를 Rollback으로 되돌립니다.
2. 코드로 되돌릴 때는 문제 커밋을 `git revert`한 PR을 만들어 병합합니다. 새 병합이 새 배포를 만듭니다.
3. Actions가 막혀 배포 워크플로가 돌지 않으면 이 Mac에서 손으로 올립니다([환경](#환경)의 명령).
