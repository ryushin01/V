// // 방의 모양(잘라 낸 모서리)·벽·문창 계산 모음입니다. 길이 단위는 모두 cm입니다.
// // 좌표계: 왼쪽 위가 (0, 0), 오른쪽이 +x, 아래쪽이 +y입니다.
import { boundsOf, polygonsOverlap, type Point } from '#shared/lib/geometry';
import type { Corner, Cutout, Opening, RoomData, Wall } from './types';

// // 방 한 변의 최소·최대 길이입니다.
export const ROOM_LIMITS = { min: 150, max: 1500 } as const;
/** 편집과 파일 불러오기에 함께 쓰는 개수 한도입니다. */
export const PLAN_LIMITS = { items: 500, openings: 40 } as const;

/** 벽 방향 목록입니다. 파일에서 온 값을 검사할 때(oneOf)와 선택 목록을 그릴 때 씁니다. */
export const WALLS = ['north', 'east', 'south', 'west'] as const satisfies readonly Wall[];

/** 모서리 목록입니다. 잘라 낼 수 있는 모서리를 찾을 때 이 순서로 고릅니다. */
export const CORNERS = ['ne', 'nw', 'se', 'sw'] as const satisfies readonly Corner[];

// // 화면에 보여 줄 벽 이름입니다.
export const WALL_LABELS: Record<Wall, string> = {
	north: '위쪽 벽',
	east: '오른쪽 벽',
	south: '아래쪽 벽',
	west: '왼쪽 벽'
};

// // 화면에 보여 줄 모서리 이름입니다.
export const CORNER_LABELS: Record<Corner, string> = {
	ne: '오른쪽 위',
	nw: '왼쪽 위',
	se: '오른쪽 아래',
	sw: '왼쪽 아래'
};

// // 방의 모양 계산에는 크기와 잘라 낸 곳만 있으면 되므로 필요한 필드만 뽑아 씁니다.
type RoomShape = Pick<RoomData, 'width' | 'depth' | 'cutouts'>;

// // 잘라 낼 수 있는 최소 크기입니다.
const MIN_CUTOUT_CM = 30;
/** 잘라 낸 뒤에도 남겨야 하는 폭입니다. */
const MIN_REMAINING_CM = 60;
// // 방 경계를 0.5cm까지는 넘어가도 "안"으로 쳐서, 벽에 딱 붙은 물건이 밖으로 판정되지 않게 합니다.
const ROOM_TOLERANCE_CM = 0.5;

// // 모서리 이름으로 그 모서리의 잘라 낸 부분을 찾습니다(없으면 undefined).
function cutoutAt(room: RoomShape, corner: Corner): Cutout | undefined {
	return room.cutouts?.find((cutout) => cutout.corner === corner);
}

/** 다른 모서리와 겹치지 않고 통로 폭이 남도록 잘라 낼 크기의 범위를 구합니다. */
export function cutoutLimits(room: RoomShape, corner: Corner) {
	// // 지금 모서리를 뺀 다른 모서리의 잘라 낸 부분들입니다.
	const others = (room.cutouts ?? []).filter((cutout) => cutout.corner !== corner);
	return {
		min: MIN_CUTOUT_CM,
		// // 최대 크기 = 방 크기 − 남겨야 할 폭 − 다른 모서리가 이미 차지한 가장 큰 폭.
		maxWidth: room.width - MIN_REMAINING_CM - Math.max(0, ...others.map((c) => c.width)),
		maxDepth: room.depth - MIN_REMAINING_CM - Math.max(0, ...others.map((c) => c.depth))
	};
}

/** 잘라 낸 모서리의 네모 꼭짓점 네 개를 돌려줍니다. */
export function cutoutPolygon(room: RoomShape, cutout: Cutout): Point[] {
	// // 왼쪽 모서리(nw·sw)면 x가 0에서 시작하고, 오른쪽이면 방 너비에서 잘린 너비를 뺀 곳에서 시작합니다.
	const left = cutout.corner === 'nw' || cutout.corner === 'sw' ? 0 : room.width - cutout.width;
	// // 위쪽 모서리(nw·ne)면 y가 0에서 시작하고, 아래쪽이면 방 깊이에서 잘린 깊이를 뺀 곳에서 시작합니다.
	const top = cutout.corner === 'nw' || cutout.corner === 'ne' ? 0 : room.depth - cutout.depth;
	return [
		{ x: left, y: top },
		{ x: left + cutout.width, y: top },
		{ x: left + cutout.width, y: top + cutout.depth },
		{ x: left, y: top + cutout.depth }
	];
}

/** 왼쪽 위에서 시계 방향으로 도는 방의 윤곽선입니다. */
export function roomOutline(room: RoomShape): Point[] {
	// // 네 모서리의 잘라 낸 부분을 미리 찾아 둡니다.
	const { width: w, depth: d } = room;
	const nw = cutoutAt(room, 'nw');
	const ne = cutoutAt(room, 'ne');
	const se = cutoutAt(room, 'se');
	const sw = cutoutAt(room, 'sw');
	return [
		// // 각 모서리마다 잘라 냈으면 안쪽으로 꺾인 점 세 개를, 아니면 원래 모서리 점 하나를 이어 붙입니다.
		...(nw
			? [
					{ x: 0, y: nw.depth },
					{ x: nw.width, y: nw.depth },
					{ x: nw.width, y: 0 }
				]
			: [{ x: 0, y: 0 }]),
		...(ne
			? [
					{ x: w - ne.width, y: 0 },
					{ x: w - ne.width, y: ne.depth },
					{ x: w, y: ne.depth }
				]
			: [{ x: w, y: 0 }]),
		...(se
			? [
					{ x: w, y: d - se.depth },
					{ x: w - se.width, y: d - se.depth },
					{ x: w - se.width, y: d }
				]
			: [{ x: w, y: d }]),
		...(sw
			? [
					{ x: sw.width, y: d },
					{ x: sw.width, y: d - sw.depth },
					{ x: 0, y: d - sw.depth }
				]
			: [{ x: 0, y: d }])
	];
}

/** 도형이 방 밖(또는 잘라 낸 곳)에 걸쳐 있는지 봅니다. */
export function isOutsideRoom(room: RoomShape, polygon: Point[]): boolean {
	// // 도형을 감싸는 네모가 방 경계를 넘었는지 먼저 봅니다.
	const bounds = boundsOf(polygon);
	if (
		bounds.minX < -ROOM_TOLERANCE_CM ||
		bounds.minY < -ROOM_TOLERANCE_CM ||
		bounds.maxX > room.width + ROOM_TOLERANCE_CM ||
		bounds.maxY > room.depth + ROOM_TOLERANCE_CM
	) {
		return true;
	}
	// // 경계 안이라도 잘라 낸 모서리와 겹치면 방 밖입니다.
	return (room.cutouts ?? []).some((cutout) =>
		polygonsOverlap(polygon, cutoutPolygon(room, cutout))
	);
}

/** 잘라 낸 부분을 뺀, 벽에서 실제로 쓸 수 있는 구간입니다. */
export function wallRange(room: RoomShape, wall: Wall): { start: number; end: number } {
	// // 벽마다 양 끝 모서리가 정해져 있어서, 그 모서리의 잘라 낸 크기만큼 구간이 줄어듭니다.
	const [startCorner, endCorner]: [Corner, Corner] =
		wall === 'north'
			? ['nw', 'ne']
			: wall === 'south'
				? ['sw', 'se']
				: wall === 'west'
					? ['nw', 'sw']
					: ['ne', 'se'];
	// // 위·아래 벽은 가로로 놓여 길이가 너비이고, 좌우 벽은 깊이입니다.
	const horizontal = wall === 'north' || wall === 'south';
	// // 모서리를 잘라 냈으면 이 벽 방향의 잘린 길이를, 아니면 0을 돌려줍니다.
	const size = (corner: Corner) => {
		const cutout = cutoutAt(room, corner);
		return cutout ? (horizontal ? cutout.width : cutout.depth) : 0;
	};
	return {
		start: size(startCorner),
		end: (horizontal ? room.width : room.depth) - size(endCorner)
	};
}

/** 벽 하나의 전체 길이입니다. */
export function wallLength(room: Pick<RoomData, 'width' | 'depth'>, wall: Wall): number {
	return wall === 'north' || wall === 'south' ? room.width : room.depth;
}

/** 문·창문 하나를 그리고 계산하는 데 쓰는 점들입니다. */
export interface OpeningGeometry {
	/** 벽에서 열린 구간의 시작점·끝점 */
	start: Point;
	end: Point;
	/** 방 안쪽을 가리키는 단위 방향 */
	inward: Point;
	/** 경첩 쪽 끝점과 반대(자유) 끝점 */
	hinge: Point;
	free: Point;
	/** 문을 90도 열었을 때 문짝 끝 */
	leafEnd: Point;
	/** 문이 여닫히는 정사각형 영역 */
	swing: Point[];
}

/** 문·창문의 시작·끝·경첩·열림 영역을 한 번에 계산합니다. */
export function openingGeometry(
	room: Pick<RoomData, 'width' | 'depth'>,
	opening: Opening
): OpeningGeometry {
	// // offset은 벽의 시작(왼쪽 또는 위)에서 문까지의 거리입니다.
	const { wall, offset, width } = opening;
	// // 벽 종류에 따라 문의 시작점이 놓이는 곳이 다릅니다.
	const start: Point =
		wall === 'north'
			? { x: offset, y: 0 }
			: wall === 'south'
				? { x: offset, y: room.depth }
				: wall === 'west'
					? { x: 0, y: offset }
					: { x: room.width, y: offset };
	// // 벽을 따라가는 방향입니다(위·아래 벽은 +x, 좌우 벽은 +y).
	const direction: Point = wall === 'north' || wall === 'south' ? { x: 1, y: 0 } : { x: 0, y: 1 };
	// // 방 안쪽으로 향하는 방향입니다.
	const inward: Point =
		wall === 'north'
			? { x: 0, y: 1 }
			: wall === 'south'
				? { x: 0, y: -1 }
				: wall === 'west'
					? { x: 1, y: 0 }
					: { x: -1, y: 0 };
	// // 시작점에서 벽을 따라 문 너비만큼 간 곳이 끝점입니다.
	const end = { x: start.x + direction.x * width, y: start.y + direction.y * width };
	// // 경첩이 어느 끝에 있는지에 따라 경첩 점과 자유 끝 점이 갈립니다.
	const hinge = opening.hinge === 'start' ? start : end;
	const free = opening.hinge === 'start' ? end : start;
	// // 문을 90도 열면 문짝 끝은 경첩에서 안쪽으로 문 너비만큼 간 곳입니다.
	const leafEnd = { x: hinge.x + inward.x * width, y: hinge.y + inward.y * width };
	// // 문이 쓸고 지나가는 정사각형(문 너비 × 문 너비)입니다. 이 안에는 물건을 두지 말아야 합니다.
	const swing = [
		start,
		end,
		{ x: end.x + inward.x * width, y: end.y + inward.y * width },
		{ x: start.x + inward.x * width, y: start.y + inward.y * width }
	];
	return { start, end, inward, hinge, free, leafEnd, swing };
}

/** 점 (x, y) 가까이에 있는 벽을 골라, 물건을 그 벽에 붙인 자리와 회전을 돌려줍니다. */
export function snapToWall(
	room: RoomShape,
	x: number,
	y: number,
	depth: number,
	width: number
): { x: number; y: number; rotation: number } {
	// // 네 벽까지의 거리를 재서 가장 가까운 벽을 고릅니다.
	const distances: [Wall, number][] = [
		['north', y],
		['south', room.depth - y],
		['west', x],
		['east', room.width - x]
	];
	distances.sort((a, b) => a[1] - b[1]);
	const wall = distances[0][0];
	// // 잘라 낸 모서리를 뺀 쓸 수 있는 벽 구간입니다.
	const range = wallRange(room, wall);
	// // 물건이 벽 구간 밖으로 나가지 않도록 중심 위치를 범위 안으로 가둡니다.
	const along = (value: number) =>
		Math.min(range.end - width / 2, Math.max(range.start + width / 2, value));
	// // 벽마다 물건의 뒷면이 벽에 닿도록 깊이의 절반만큼 띄우고, 정면이 방 안쪽을 보게 회전시킵니다.
	if (wall === 'north') return { x: along(x), y: depth / 2, rotation: 0 };
	if (wall === 'south') return { x: along(x), y: room.depth - depth / 2, rotation: 180 };
	if (wall === 'west') return { x: depth / 2, y: along(y), rotation: 270 };
	return { x: room.width - depth / 2, y: along(y), rotation: 90 };
}
