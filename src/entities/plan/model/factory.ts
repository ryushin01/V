// ─────────────────────────────────────────────────────────────────────────────
// 새 배치도·복사본·예시 배치도를 만드는 함수 모음입니다.
// ─────────────────────────────────────────────────────────────────────────────

// 겹치지 않는 고유 id를 만드는 공용 함수입니다.
import { createId } from '#shared/lib/id';
import type { ItemData, PlanData } from './types';

// 새 방의 기본 크기(cm)입니다. `as const`로 값이 바뀌지 않게 고정합니다.
const DEFAULT_ROOM_SIZE = { width: 400, depth: 320 } as const;

/** 물건이 없는 빈 배치도를 만듭니다. 문 하나만 남쪽 벽에 둡니다. */
export function createEmptyPlan(name = '새 배치도'): PlanData {
	return {
		// version은 저장 형식의 번호입니다. 나중에 형식이 바뀌면 이 값으로 옛 파일을 알아봅니다.
		version: 1,
		id: createId(),
		name,
		updatedAt: Date.now(),
		items: [],
		room: {
			...DEFAULT_ROOM_SIZE,
			openings: [
				{ id: createId(), kind: 'door', wall: 'south', offset: 290, width: 90, hinge: 'end' }
			]
		}
	};
}

// 예시 배치도에서 물건 하나를 쉽게 적으려는 도우미입니다(id는 자동으로 붙임).
function place(
	catalogId: string,
	x: number,
	y: number,
	rotation = 0,
	price = 0,
	label = ''
): ItemData {
	return { id: createId(), catalogId, x, y, rotation, price, label };
}

/** 배치도를 새 id로 복사합니다. 같은 방에서 가구 배치를 A안·B안으로 비교할 때 씁니다. */
export function copyPlan(plan: PlanData): PlanData {
	return {
		// structuredClone으로 깊은 복사를 해서 원본과 물건 목록이 서로 영향을 주지 않게 합니다.
		...structuredClone(plan),
		id: createId(),
		// 이름 길이 한도(60자) 안에 " 사본"(3자)이 들어가도록 앞 57자만 씁니다.
		name: `${plan.name.slice(0, 57)} 사본`,
		updatedAt: Date.now()
	};
}

/** 예시 금액은 모두 가상의 값입니다. */
export function createSamplePlan(): PlanData {
	return {
		version: 1,
		id: createId(),
		name: '예시: 책상과 TV를 함께 쓰는 방',
		updatedAt: Date.now(),
		// 방은 460×380cm, 남쪽 벽에 문, 북쪽 벽에 창문이 있습니다.
		room: {
			width: 460,
			depth: 380,
			openings: [
				{ id: createId(), kind: 'door', wall: 'south', offset: 20, width: 90, hinge: 'start' },
				{ id: createId(), kind: 'window', wall: 'north', offset: 240, width: 160, hinge: 'start' }
			]
		},
		// 물건: (카탈로그 id, 중심 x, 중심 y, 회전°, 가상 가격). 책상 위 물건은 책상과 같은 자리에 둡니다.
		items: [
			place('desk-160', 85, 40, 0, 320000),
			place('monitor-34', 85, 25, 0, 690000),
			place('pc-tower', 148, 40, 0, 1800000),
			place('gaming-chair', 85, 120, 0, 390000),
			place('strip-6', 85, 12, 0, 25000),
			place('outlet-2', 170, 2, 0),
			place('tv-stand', 440, 215, 90, 280000),
			place('tv-55', 445, 215, 90, 1250000),
			place('console', 447, 320, 90, 620000),
			place('subwoofer', 440, 100, 0, 240000),
			place('strip-4', 425, 345, 90, 18000),
			place('outlet-2', 458, 335, 90),
			place('sofa-2', 245, 210, 90, 760000)
		]
	};
}
