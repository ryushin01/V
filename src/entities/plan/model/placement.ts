// ─────────────────────────────────────────────────────────────────────────────
// 새 물건을 놓을 "빈자리"를 찾는 계산입니다. 모든 좌표와 크기의 단위는 cm입니다.
// ─────────────────────────────────────────────────────────────────────────────

// 도형 계산(꼭짓점·겹침·좌표 변환)은 공용 geometry 모듈에서 가져옵니다.
import { boundsOf, corners, localToWorld, polygonsOverlap } from '#shared/lib/geometry';
import { getCatalogEntry, resolveEntry } from './catalog';
import { isOutsideRoom, snapToWall } from './room';
import type { CatalogEntry, ItemData, RoomData } from './types';

// 자리를 찾을 때 한 번에 옮기는 간격입니다(10cm 격자).
const GRID_CM = 10;

// 카탈로그 항목을 (x, y)에 rotation만큼 돌려 놓았을 때의 네 꼭짓점을 돌려줍니다.
function polygonFor(entry: CatalogEntry, x: number, y: number, rotation = 0) {
	return corners({ cx: x, cy: y, width: entry.width, depth: entry.depth, rotation });
}

/** 새 물건을 겹치지 않는 자리에 놓습니다. 빈자리가 없으면 방 가운데에 둡니다. */
export function findFreeSpot(
	room: RoomData,
	items: readonly ItemData[],
	entry: CatalogEntry
): { x: number; y: number; rotation: number } {
	// 같은 층(바닥·벽·책상 위 등)의 물건끼리만 겹침을 따집니다. 책상 위 물건은 바닥 물건과 겹쳐도 됩니다.
	const sameLayer = items
		.map((item) => ({ item, entry: resolveEntry(item) }))
		.filter((other) => other.entry.layer === entry.layer);
	// (x, y, rotation)에 놓으면 같은 층의 다른 물건과 겹치는지 검사합니다.
	const collides = (x: number, y: number, rotation: number) => {
		const polygon = polygonFor(entry, x, y, rotation);
		return sameLayer.some((other) =>
			polygonsOverlap(
				polygon,
				polygonFor(other.entry, other.item.x, other.item.y, other.item.rotation)
			)
		);
	};

	// 벽에 거는 물건(창문 쪽 장식 등)은 위쪽 벽을 따라 30cm 간격으로 자리를 찾습니다.
	if (entry.layer === 'wall') {
		for (let x = entry.width; x <= room.width - entry.width; x += GRID_CM * 3) {
			const spot = snapToWall(room, x, 0, entry.depth, entry.width);
			if (!collides(spot.x, spot.y, spot.rotation)) return spot;
		}
		// 빈 곳이 없으면 아래쪽 벽 가운데에 둡니다.
		return snapToWall(room, room.width / 2, room.depth, entry.depth, entry.width);
	}

	// 책상 위에 놓는 물건(패드·조명·모니터암 포함)은 책상이나 장 위에서 자리를 찾습니다.
	if (entry.layer === 'surface' || entry.layer === 'mat' || entry.layer === 'mount') {
		// 올려 둘 수 있는 받침(책상·장)만 모읍니다.
		const supports = items.filter((item) => {
			const kind = getCatalogEntry(item.catalogId).kind;
			return kind === 'desk' || kind === 'stand';
		});
		for (const support of supports) {
			const supportEntry = resolveEntry(support);
			// 받침의 중심·크기·회전을 한 덩어리로 묶어 좌표 변환에 씁니다.
			const rect = {
				cx: support.x,
				cy: support.y,
				width: supportEntry.width,
				depth: supportEntry.depth,
				rotation: support.rotation
			};
			// 받침 가장자리를 넘지 않도록, 중심이 움직일 수 있는 절반 범위를 구합니다.
			const halfW = (supportEntry.width - entry.width) / 2;
			const halfD = (supportEntry.depth - entry.depth) / 2;
			for (let ly = -halfD; ly <= halfD; ly += GRID_CM) {
				// 가운데(0)에서 시작해 좌우로 번갈아 넓혀 가며 가운데에 가까운 자리를 먼저 고릅니다.
				for (let offset = 0; offset <= halfW; offset += GRID_CM) {
					for (const lx of offset === 0 ? [0] : [offset, -offset]) {
						// 받침 기준 좌표(lx, ly)를 방 좌표로 바꿉니다.
						const world = localToWorld(rect, lx, ly);
						if (!collides(world.x, world.y, support.rotation)) {
							// 받침과 같은 방향으로 놓아 줄을 맞춥니다.
							return { x: world.x, y: world.y, rotation: support.rotation };
						}
					}
				}
			}
		}
	}

	// 일반 바닥 물건: 방 안을 왼쪽 위부터 격자로 훑으며 처음 만나는 빈자리를 씁니다.
	const halfW = entry.width / 2;
	const halfD = entry.depth / 2;
	for (let y = halfD; y <= room.depth - halfD; y += GRID_CM) {
		for (let x = halfW; x <= room.width - halfW; x += GRID_CM) {
			if (!collides(x, y, 0) && !isOutsideRoom(room, polygonFor(entry, x, y))) {
				return { x, y, rotation: 0 };
			}
		}
	}
	// 끝까지 빈자리가 없으면 방 한가운데에 둡니다(겹쳐도 일단 놓이게 함).
	return { x: room.width / 2, y: room.depth / 2, rotation: 0 };
}

/** 회전한 물건이 중심에서 좌우(hx)·상하(hy)로 얼마나 뻗는지 돌려줍니다. 방 밖으로 못 나가게 막을 때 씁니다. */
export function halfExtents(entry: CatalogEntry, rotation: number): { hx: number; hy: number } {
	// 중심이 (0, 0)일 때의 꼭짓점 범위라서 최댓값이 곧 중심에서의 거리입니다.
	const bounds = boundsOf(polygonFor(entry, 0, 0, rotation));
	return { hx: bounds.maxX, hy: bounds.maxY };
}
