// 테스트: 도면 이름표 자리와 겹침 감추기
import { describe, expect, it } from 'vitest';
import { createEmptyPlan } from '#entities/plan';
import { EditorSession } from '../model/session.svelte';
import { labelPoint, overlappedLabels, type LabelSource } from './item-labels';

/** 이름과 가운데 좌표만 다른, 이름표를 그릴 만큼 큰 물건 */
function item(id: string, name: string, x: number, y: number): LabelSource {
	const session = new EditorSession(createEmptyPlan());
	session.addItem('outlet-2');
	const { entry } = session.items[0];
	return {
		id,
		name,
		x,
		y,
		rect: { cx: x, cy: y, width: 120, depth: 40, rotation: 0 },
		entry: { ...entry, width: 120, depth: 40, layer: 'surface', kind: 'monitor' }
	};
}

describe('labelPoint', () => {
	it('화면에서 작게 보이는 물건은 이름표를 그리지 않습니다', () => {
		expect(labelPoint(item('a', '모니터', 100, 100), 1)).toEqual({ x: 100, y: 100 });
		expect(labelPoint(item('a', '모니터', 100, 100), 0.3)).toBeNull();
	});
});

describe('overlappedLabels', () => {
	it('같은 자리에 겹친 이름표는 앞의 것만 남기고 감춥니다', () => {
		const hidden = overlappedLabels(
			[
				item('g9', 'Odyssey OLED G9 49인치 (G95SC)', 200, 27),
				// 촬영 배치 그대로: 모니터(Y 27)와 그 아래 선반(Y 17)은 화면에서 17px 떨어진 두 줄
				item('stilo', 'STILO 스탠드 모니터 선반 1000', 200, 17),
				item('chair', 'Omni 다이나믹 인체공학 의자', 200, 135)
			],
			1.7
		);
		expect([...hidden]).toEqual(['stilo']);
	});

	it('옆으로 충분히 떨어진 이름표는 모두 보입니다', () => {
		const hidden = overlappedLabels(
			[item('left', 'QR65 패시브', 60, 22), item('right', 'QR65 액티브', 340, 22)],
			1.7
		);
		expect(hidden.size).toBe(0);
	});

	it('화면을 키워 이름표가 서로 떨어지면 다시 보입니다', () => {
		const pair = [item('a', 'FC980C 무접점', 190, 68), item('b', 'BARCO 모션데스크', 200, 60)];
		expect(overlappedLabels(pair, 1.7).has('b')).toBe(true);
		expect(overlappedLabels(pair, 6).size).toBe(0);
	});
});
