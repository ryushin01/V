// Svelte 5의 attachment(첨부) 타입입니다. 요소에 {@attach reveal}로 붙여 쓰는 함수의 모양을 정합니다.
import type { Attachment } from 'svelte/attachments';

/**
 * 요소가 화면에 들어올 때 나타나게 합니다(스크롤 등장 효과). 모양은 CSS의 [data-reveal]이 맡습니다.
 * 동작 줄이기를 켠 사용자에게는 처음부터 보입니다.
 */
export const reveal: Attachment<HTMLElement> = (node) => {
	// 운영체제에서 "동작 줄이기"를 켰다면 효과 없이 그대로 둡니다.
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	// 아직 보이지 않은 상태로 표시합니다(CSS가 투명하게 만듦).
	node.dataset.reveal = 'pending';
	// IntersectionObserver는 요소가 화면에 들어왔는지 브라우저가 알려 주는 API입니다(스크롤 이벤트보다 가벼움).
	const observer = new IntersectionObserver(
		(entries) => {
			// 화면에 들어온 기록이 하나도 없으면 기다립니다.
			if (!entries.some((entry) => entry.isIntersecting)) return;
			// 들어왔으면 나타난 상태로 바꾸고(CSS가 서서히 보여 줌)
			node.dataset.reveal = 'done';
			// 한 번 나타나면 더 볼 필요가 없으므로 관찰을 멈춥니다.
			observer.disconnect();
		},
		// 화면 아래쪽 8% 안까지 올라와야 들어온 것으로 봅니다(너무 일찍 나타나지 않게).
		{ rootMargin: '0px 0px -8% 0px' }
	);
	// 이 요소를 관찰하기 시작합니다.
	observer.observe(node);
	// attachment가 돌려주는 함수는 요소가 사라질 때 불립니다. 관찰을 정리합니다.
	return () => observer.disconnect();
};
