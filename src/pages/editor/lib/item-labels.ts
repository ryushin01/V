// 도면 위 물건 이름표를 어디에 그릴지, 서로 겹치는 이름표 가운데 어느 것을 감출지 계산합니다.
import { localToWorld, type Point } from '#shared/lib/geometry';
import type { PlacedItem } from '../model/placed-item.svelte';

/** 이름표 계산에 필요한 물건 정보 */
export type LabelSource = Pick<PlacedItem, 'id' | 'name' | 'x' | 'y' | 'rect' | 'entry'>;

/** 이름표 글자 크기(화면 px). PlanItem이 그릴 때도 같은 값을 씁니다. */
export const LABEL_FONT_PX = 11;
/** 이름표 한 줄이 차지하는 높이(글자 크기의 배수). 위아래로 바로 붙은 두 줄도 겹친 것으로 봅니다. */
const LABEL_LINE_HEIGHT = 1.4;
/** 이름표끼리 이만큼(화면 px) 떨어져 있어야 겹치지 않은 것으로 봅니다(글자 테두리 3px 포함). */
const LABEL_GAP_PX = 4;

/**
 * 이름표를 그릴 자리(방 좌표 cm)입니다. 그리지 않으면 null.
 * 화면에서 충분히 크고(64×22px 이상) 벽 물건이 아닐 때만 그립니다(글자가 넘치는 것을 막음).
 */
export function labelPoint(item: LabelSource, scale: number): Point | null {
	const { entry } = item;
	if (entry.width * scale < 64 || entry.depth * scale < 22 || entry.layer === 'wall') return null;
	// 책상과 TV장은 위에 놓인 물건을 가리지 않게 이름을 앞쪽 가장자리로 내립니다.
	return entry.kind === 'desk' || entry.kind === 'stand'
		? localToWorld(item.rect, 0, entry.depth * 0.32)
		: { x: item.x, y: item.y };
}

/** 이름표의 화면 폭(px) 어림값: 고정폭 글꼴이라 영문·숫자는 0.6em, 한글 등 전각 글자는 1em */
function labelWidthPx(name: string): number {
	let em = 0;
	for (const char of name) em += char.charCodeAt(0) < 0x2e80 ? 0.6 : 1;
	return em * LABEL_FONT_PX;
}

/**
 * 다른 이름표와 겹쳐 감춰야 할 물건 id 모음입니다.
 * 앞에 있는 물건부터 자리를 잡고(먼저 온 것이 우선), 이미 자리 잡은 이름표와 겹치면 감춥니다.
 */
export function overlappedLabels(items: readonly LabelSource[], scale: number): Set<string> {
	// 이미 자리 잡은 이름표 상자(화면 px, 가운데 정렬이라 반 크기씩 펼침)
	const taken: { left: number; right: number; top: number; bottom: number }[] = [];
	const hidden = new Set<string>();
	for (const item of items) {
		const point = labelPoint(item, scale);
		if (!point) continue;
		const halfWidth = labelWidthPx(item.name) / 2 + LABEL_GAP_PX / 2;
		const halfHeight = (LABEL_FONT_PX * LABEL_LINE_HEIGHT) / 2 + LABEL_GAP_PX / 2;
		const box = {
			left: point.x * scale - halfWidth,
			right: point.x * scale + halfWidth,
			top: point.y * scale - halfHeight,
			bottom: point.y * scale + halfHeight
		};
		const overlaps = taken.some(
			(other) =>
				box.left < other.right &&
				other.left < box.right &&
				box.top < other.bottom &&
				other.top < box.bottom
		);
		if (overlaps) hidden.add(item.id);
		else taken.push(box);
	}
	return hidden;
}
