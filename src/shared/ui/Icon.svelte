<!-- module 스크립트는 컴포넌트를 몇 번 쓰든 한 번만 실행됩니다. 아이콘 모양 표를 여기 둡니다. -->
<script lang="ts" module>
	// 24×24 격자 위에 그린 선 아이콘의 SVG 경로(d 속성)입니다. M은 펜 옮기기, L·H·V는 직선, A는 호입니다.
	const PATHS = {
		// 더하기(확대, 추가)
		plus: 'M12 5v14M5 12h14',
		// 빼기(축소)
		minus: 'M5 12h14',
		// 되돌리기
		undo: 'M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12',
		// 다시 실행
		redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0 0 12',
		// 왼쪽으로 회전
		rotateLeft: 'M4 5v6h6M4.6 11A8 8 0 1 1 6 17',
		// 오른쪽으로 회전
		rotateRight: 'M20 5v6h-6M19.4 11A8 8 0 1 0 18 17',
		// 휴지통(삭제)
		trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
		// 복사·복제
		copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
		// 내려받기
		download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
		// 올리기(불러오기)
		upload: 'M12 16V5M7 9l5-5 5 5M4 20h16',
		// 확인 표시(통과)
		check: 'M5 12.5 10 18l9-11',
		// 경고 삼각형
		alert: 'M12 4 2.5 20h19zM12 10v5M12 17.5v.5',
		// 정지 팔각형(오류)
		stop: 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM8.5 8.5l7 7M15.5 8.5l-7 7',
		// 화면에 맞추기
		fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
		// 방향 화살표 네 개
		left: 'M15 5l-7 7 7 7',
		right: 'M9 5l7 7-7 7',
		up: 'M5 15l7-7 7 7',
		down: 'M5 9l7 7 7-7',
		// 해(밝은 테마)
		sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
		// 달(어두운 테마)
		moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10',
		// 키보드(단축키 안내)
		keyboard: 'M3 7h18v11H3zM7 11h.5M11 11h.5M15 11h.5M8 15h8',
		// 오른쪽 위 대각선 화살표(버튼 장식)
		arrow: 'M6 18 18 6M9 6h9v9',
		// 공유
		share: 'M12 15V4M8 8l4-4 4 4M5 12v8h14v-8',
		// 겹친 층(X-ray)
		layers: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5',
		// 자(거리 재기)
		ruler: 'M4 16 16 4l4 4L8 20zM7 13l1.5 1.5M10 10l2 2M13 7l1.5 1.5',
		// 그림(그림 저장, 평면도 이미지)
		image: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5h.01'
		// as const로 키 이름을 리터럴 타입으로 고정합니다.
	} as const;

	// 아이콘 이름 타입: 위 표의 키 중 하나만 쓸 수 있습니다(오타를 타입 검사가 잡음).
	export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
	// 아이콘 이름과 크기(px, 기본 18)를 받습니다.
	let { name, size = 18 }: { name: IconName; size?: number } = $props();
</script>

<!--
	선 색은 currentColor라 둘러싼 글자색을 따릅니다. 아이콘은 꾸밈이므로 aria-hidden으로 숨기고,
	focusable="false"로 옛 브라우저에서 Tab 초점이 SVG에 가지 않게 합니다. 이름은 감싼 버튼의 aria-label이 줍니다.
-->
<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.75"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
>
	<path d={PATHS[name]} />
</svg>
