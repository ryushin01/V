import type { OnNavigate } from '$app/navigation';

/**
 * 앱 안에서 화면을 옮길 때(첫 화면 → 편집 등) View Transitions API로 두 화면을 부드럽게 겹쳐 바꿉니다.
 * 지원하지 않는 브라우저와 동작 줄이기를 켠 사용자는 바로 바뀝니다. 같은 화면 안의 이동(해시)은 건너뜁니다.
 */
export function crossfadeNavigation(navigation: OnNavigate): Promise<void> | void {
	if (typeof document.startViewTransition !== 'function') return;
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
	return new Promise((resolve) => {
		document.startViewTransition(async () => {
			resolve();
			await navigation.complete;
		});
	});
}
