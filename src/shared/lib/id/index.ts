/**
 * 겹치지 않는 id를 만듭니다. 배치도·물건·문 같은 항목마다 붙여 서로 구분합니다.
 */
export function createId(): string {
	// 최신 브라우저는 crypto.randomUUID()로 충돌 걱정 없는 UUID를 만들 수 있습니다.
	if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
	// 없는 환경(오래된 브라우저, 일부 테스트 환경)에서는 시각과 난수를 이어 붙여 만듭니다.
	return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
