// ─────────────────────────────────────────────────────────────────────────────
// 같은 브라우저의 여러 탭이 서로 저장·삭제를 알 수 있게 하는 알림 통로입니다.
// 서버 없이 BroadcastChannel(같은 출처의 탭끼리 메시지를 주고받는 브라우저 기능)을 씁니다.
// ─────────────────────────────────────────────────────────────────────────────
import { isRecord } from '../model/guards';

/** 같은 브라우저의 다른 탭에 알리는 배치도 저장·삭제와 내 제품 변경입니다. */
export type PlanChange =
	// 배치도를 저장했다: 어떤 배치도를 언제 저장했는지
	| { type: 'saved'; id: string; updatedAt: number }
	// 배치도를 삭제했다
	| { type: 'deleted'; id: string }
	// 내 제품(직접 등록한 제품)이 바뀌었다
	| { type: 'products' };

// 채널 이름. 같은 이름으로 연 탭끼리만 메시지를 주고받습니다.
const CHANNEL_NAME = 'v-plans';
// 알림을 받겠다고 등록한 함수들. Set이라 같은 함수를 두 번 넣어도 한 번만 불립니다.
const listeners = new Set<(change: PlanChange) => void>();
// undefined: 아직 안 열어 봄, null: 이 브라우저는 지원하지 않음, 그 외: 열린 채널
let channel: BroadcastChannel | null | undefined;

/** 다른 탭에서 온 메시지를 검사해 PlanChange로 바꿉니다. 모양이 틀리면 null입니다(바깥 값은 믿지 않음). */
function parseChange(data: unknown): PlanChange | null {
	if (!isRecord(data)) return null;
	const { type, id, updatedAt } = data;
	if (type === 'products') return { type };
	// 나머지 종류는 id가 꼭 있어야 합니다.
	if (typeof id !== 'string') return null;
	if (type === 'deleted') return { type, id };
	if (type === 'saved' && typeof updatedAt === 'number') return { type, id, updatedAt };
	return null;
}

/** 탭마다 채널 하나를 씁니다. 같은 채널 객체가 보낸 메시지는 자기에게 오지 않으므로 이 탭의 변경은 받지 않습니다. */
function getChannel(): BroadcastChannel | null {
	// 이미 판단했다면(열었거나, 지원하지 않는다고 확인했다면) 그 결과를 그대로 씁니다.
	if (channel !== undefined) return channel;
	// 오래된 브라우저·서버 환경에는 BroadcastChannel이 없습니다.
	if (typeof BroadcastChannel === 'undefined') return (channel = null);
	channel = new BroadcastChannel(CHANNEL_NAME);
	// 메시지가 오면 검사한 뒤 등록된 모든 함수에 전달합니다.
	channel.onmessage = (event: MessageEvent) => {
		const change = parseChange(event.data);
		if (change) for (const listener of listeners) listener(change);
	};
	// Node(단위 테스트)에서는 열린 채널이 프로세스를 붙잡지 않게 합니다. 브라우저에는 없는 함수입니다.
	(channel as BroadcastChannel & { unref?: () => void }).unref?.();
	return channel;
}

/** 다른 탭에 알립니다. 채널을 쓸 수 없는 브라우저에서는 조용히 넘어갑니다. */
export function announcePlanChange(change: PlanChange): void {
	try {
		getChannel()?.postMessage(change);
	} catch {
		// 알림은 편의 기능이라 실패해도 저장에는 영향이 없습니다.
	}
}

/** 다른 탭의 저장·삭제를 받습니다. 구독을 끊는 함수를 돌려줍니다. */
export function onPlanChange(listener: (change: PlanChange) => void): () => void {
	// 채널을 미리 열어 두어야 첫 메시지를 놓치지 않습니다.
	getChannel();
	listeners.add(listener);
	// 화면이 사라질 때 이 함수를 불러 등록을 취소합니다(안 하면 사라진 화면이 계속 알림을 받음).
	return () => {
		listeners.delete(listener);
	};
}
