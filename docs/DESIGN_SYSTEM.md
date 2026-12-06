# 디자인 시스템

My First Gear 쇼핑몰의 HUD 개편(레퍼런스 The Spark)에 맞춘 디자인입니다(1.3.0). 토큰은 `src/app/styles/global.css`의 CSS 변수이고, 어두운 테마가 기본이며 밝은 테마는 흑백을 뒤집은 화면입니다. X-ray는 청사진 색 그대로입니다. 상세 설명은 [개발 가이드의 디자인(HUD)](development.md#디자인-hud)에 있습니다.

## 색(밝은 테마 / 어두운 테마)

| 토큰                         | 밝은 테마             | 어두운 테마           | 쓰임                               |
| ---------------------------- | --------------------- | --------------------- | ---------------------------------- |
| `--paper` / `--paper-2`      | `#f5f5f2` / `#e6e6e1` | `#050505` / `#111113` | 바탕                               |
| `--ink` / `--ink-2`          | `#0a0a0a` / `#3d3d42` | `#f5f5f2` / `#bbb`    | 글자                               |
| `--steel`                    | `#5c5c63`             | `#9a9aa2`             | 보조 글자·눈금                     |
| `--accent` / `--accent-deep` | `#ff3131` / `#c62828` | `#ff3131` / `#ff6b6b` | 강조(빨강)                         |
| `--ok`                       | `#1b6e3c`             | `#6fd69a`             | 정상 상태                          |
| `--white`                    | `#fff`                | `#fff`                | 홈 인트로의 흰 삼각형(테마와 무관) |

## 글꼴·모양·움직임

- 큰 제목은 Cormorant Upright + Diphylleia, 본문은 IBM Plex Sans KR, 라벨·치수는 IBM Plex Mono + 나눔고딕코딩(`--font-display`, `--font-sans`, `--font-mono`). 한글 글꼴은 `pnpm fonts`가 화면에 쓰인 글자만 담은 조각과 나머지 조각으로 나눕니다.
- 모서리는 각지게(`--radius-media`·`--radius-field`: 0), 바탕은 120px 십자 격자(`--crosshair`)와 움직이지 않는 필름 노이즈(`--noise`), 공용 표시는 `.hud-tag`(뒤집은 라벨)와 `.hud-frame`(모서리 조준선).
- 움직임은 `--ease`, 동작 줄이기를 따릅니다. 간격은 `--shell`, 룰러 크기는 `--ruler-x`·`--ruler-y`, 상단 높이 `--nav-h`.

## 공용 컴포넌트(`src/shared/ui`)

`BrandMark`, `Button`, `Dialog`, `Icon`, `LiveMessage`(`role="status"` 안내 영역), `NumberField`, `PageMeta`(화면 제목·공유 미리보기), `Ruler`, `Select`. `Icon`을 뺀 컴포넌트 옆에 스토리와 테스트가 있고, 스토리는 `e2e/storybook/stories.spec.ts`가 axe 검사와 시각 비교를 합니다.

접근성 기준은 [접근성 점검](accessibility.md)에 있습니다.
