// ─────────────────────────────────────────────────────────────────────────────
// 편집 화면 한 번(배치도 하나를 여는 동안)의 상태와 동작입니다. 물건·방·평면도 이미지·선택·되돌리기를 모두 여기서 관리하고,
// 화면 컴포넌트는 이 클래스의 값을 읽고 메서드를 부르기만 합니다. 길이는 cm, 각도는 °입니다.
// ─────────────────────────────────────────────────────────────────────────────
import { createId } from '#shared/lib/id';
import { distance, normalizeAngle, type Point } from '#shared/lib/geometry';
import { josa } from '#shared/lib/josa';
import {
	analyzePlan,
	findFreeSpot,
	getCatalogEntry,
	halfExtents,
	CORNERS,
	cutoutLimits,
	PLAN_LIMITS,
	ROOM_LIMITS,
	SPEC_LIMITS,
	snapToWall,
	wallRange,
	type CatalogEntry,
	type ItemData,
	type Opening,
	type PlanData,
	type RoomData,
	type Cutout,
	type Underlay,
	type SpecKey
} from '#entities/plan';
import { PlacedItem } from './placed-item.svelte';
import { Viewport } from './viewport.svelte';

// 되돌리기용 사진: 어느 한 시점의 방·물건·평면도 이미지.
interface Snapshot {
	room: RoomData;
	items: ItemData[];
	underlay: Underlay | null;
}

/** 방향 키로 물건을 옮길 때의 방향 */
export type Direction = 'left' | 'right' | 'up' | 'down';

// 되돌리기 기록은 최대 100개까지만 남깁니다.
const HISTORY_LIMIT = 100;
// 같은 종류의 조작(같은 키로 연달아 누르기 등)이 0.7초 안에 이어지면 되돌리기 한 번으로 묶습니다.
const COALESCE_MS = 700;
// 끌 때 5cm 격자에 맞추고, 벽에서 8cm 안이면 벽에 붙입니다.
const GRID_CM = 5;
const WALL_SNAP_CM = 8;

// 방향의 한국어 이름과, 방향별 (dx, dy) 이동 벡터입니다(위쪽은 y가 줄어드는 방향).
const DIRECTION_LABEL: Record<Direction, string> = {
	left: '왼쪽',
	right: '오른쪽',
	up: '위쪽',
	down: '아래쪽'
};
const DIRECTION_VECTOR: Record<Direction, [number, number]> = {
	left: [-1, 0],
	right: [1, 0],
	up: [0, -1],
	down: [0, 1]
};

/** 큰 이미지 문자열은 참조로 비교합니다. */
function sameSnapshot(a: Snapshot, b: Snapshot): boolean {
	// 큰 이미지 글자는 빼고 나머지를 JSON으로 만들어 비교합니다.
	const body = (snapshot: Snapshot) =>
		JSON.stringify({
			room: snapshot.room,
			items: snapshot.items,
			underlay: snapshot.underlay && { ...snapshot.underlay, src: '' }
		});
	return a.underlay?.src === b.underlay?.src && body(a) === body(b);
}

/** 이름을 한 번도 정하지 않은 배치도에 씁니다. */
const DEFAULT_NAME = '새 배치도';

export class EditorSession {
	readonly id: string;
	// viewport: 도면의 확대·이동 상태를 따로 맡는 객체입니다.
	readonly viewport = new Viewport();

	// 이름 입력란에 보이는 값입니다(# 은 클래스 밖에서 못 보는 비공개 필드).
	#name = $state('');
	/** 마지막으로 확정한 이름(불러올 때, 입력란을 떠날 때). 입력란을 비우면 이 이름으로 저장합니다. */
	#lastName = DEFAULT_NAME;
	// 화면에 보이는 상태: 방, 놓인 물건, 선택한 물건 id, 스크린리더 안내문, 평면도 이미지, 축척 맞추기 점.
	room = $state<RoomData>({ width: 0, depth: 0, openings: [] });
	items = $state<PlacedItem[]>([]);
	selectedId = $state<string | null>(null);
	announcement = $state('');
	underlay = $state.raw<Underlay | null>(null);
	/** 두 점으로 축척을 맞추는 중이면 찍은 점을 담습니다. */
	calibration = $state.raw<{ points: Point[] } | null>(null);
	focusRequest = $state<{ id: string | null } | null>(null);

	// 되돌리기(#past)·다시 실행(#future) 기록. 값을 통째로 바꿔 끼우므로 깊은 반응성이 필요 없는 $state.raw를 씁니다.
	#past = $state.raw<Snapshot[]>([]);
	#future = $state.raw<Snapshot[]>([]);
	// 같은 조작을 묶기 위한 마지막 조작 이름·시각, 끌기 시작 때의 사진입니다.
	#lastKey: string | null = null;
	#lastTime = 0;
	#gestureStart: Snapshot | null = null;
	/** 끌기 중인지. 끌기가 끝나면 미뤄 둔 다른 탭 동기화를 하도록 반응형으로 둡니다. */
	#gesturing = $state(false);

	// 계산되는 값들: 선택한 물건, 점검 결과, 더 추가할 수 있는지, 되돌리기·다시 실행 가능 여부.
	readonly selected = $derived(this.#find(this.selectedId) ?? null);
	readonly analysis = $derived(analyzePlan(this.room, this.items));
	readonly canAddItem = $derived(this.items.length < PLAN_LIMITS.items);
	readonly canAddOpening = $derived(this.room.openings.length < PLAN_LIMITS.openings);
	readonly canUndo = $derived(this.#past.length > 0);
	readonly canRedo = $derived(this.#future.length > 0);

	// 저장된 배치도로 세션을 시작합니다.
	constructor(plan: PlanData) {
		this.id = plan.id;
		this.#acceptName(plan.name);
		this.room = plan.room;
		this.items = plan.items.map((item) => new PlacedItem(item));
		this.underlay = plan.underlay ?? null;
	}

	/** id로 물건을 찾습니다. 여러 동작(옮기기, 회전, 규격 바꾸기 …)이 같은 찾기를 씁니다. */
	#find(id: string | null): PlacedItem | undefined {
		return id === null ? undefined : this.items.find((item) => item.id === id);
	}

	/** 입력란에 보이는 이름입니다. 입력하는 동안에는 비어 있을 수 있습니다. */
	get name(): string {
		return this.#name;
	}

	set name(value: string) {
		this.#name = value;
	}

	/** 저장하고 목록·제목에 쓰는 이름입니다. 입력란을 비우면 마지막으로 확정한 이름을 씁니다. */
	get savedName(): string {
		return this.#name.trim() || this.#lastName;
	}

	/**
	 * 이름 입력란을 떠날 때 부릅니다. 비어 있으면 마지막으로 확정한 이름으로 되돌리고, 아니면 확정합니다.
	 * 글자를 지우는 동안의 중간 값('거실' → '거')은 확정하지 않습니다.
	 */
	commitName() {
		const name = this.#name.trim();
		if (name) this.#lastName = name;
		else this.#name = this.#lastName;
	}

	// 불러온 이름을 입력란과 "마지막 확정 이름"에 함께 넣습니다.
	#acceptName(name: string) {
		this.#name = name;
		this.#lastName = name.trim() || DEFAULT_NAME;
	}

	// 끌기 시작 사진을 두거나 지우고, 끌기 중 여부(#gesturing)를 맞춥니다.
	#setGesture(snapshot: Snapshot | null) {
		this.#gestureStart = snapshot;
		this.#gesturing = snapshot !== null;
	}

	/** 지금 상태를 저장할 배치도 데이터로 바꿉니다. */
	toData(): PlanData {
		const { room, items, underlay } = this.#capture();
		return {
			version: 1,
			id: this.id,
			name: this.savedName,
			room,
			items,
			updatedAt: Date.now(),
			...(underlay ? { underlay } : {}),
			...this.#customEntries()
		};
	}

	/** 배치도에 놓인 직접 등록 제품의 정의를 함께 담습니다. */
	#customEntries(): { customEntries?: CatalogEntry[] } {
		// 배치도에 놓인 물건 중 "내 제품"의 정의만 모읍니다(id로 중복 제거).
		const used: Record<string, CatalogEntry> = {};
		for (const item of this.items) {
			const entry = getCatalogEntry(item.catalogId);
			if (entry.custom) used[entry.id] = $state.snapshot(entry);
		}
		const customEntries = Object.values(used);
		return customEntries.length > 0 ? { customEntries } : {};
	}

	// 지금 상태의 사진을 찍습니다($state.snapshot으로 반응형 껍데기를 벗김).
	#capture(): Snapshot {
		return {
			room: $state.snapshot(this.room),
			items: this.items.map((item) => item.toData()),
			underlay: this.underlay
		};
	}

	// 사진대로 상태를 되돌립니다. 방은 깊은 복사하고, 사라진 물건을 선택 중이었다면 선택을 풉니다.
	#restore(snapshot: Snapshot) {
		this.room = structuredClone(snapshot.room);
		this.items = snapshot.items.map((item) => new PlacedItem(item));
		this.underlay = snapshot.underlay;
		if (!snapshot.underlay) this.calibration = null;
		if (!this.items.some((item) => item.id === this.selectedId)) this.selectedId = null;
	}

	// 조작이 끝났을 때 호출: 바뀐 게 없으면 기록하지 않고, 같은 조작이 이어지면(coalesce) 한 기록으로 묶습니다.
	#commit(before: Snapshot, key: string | null = null) {
		this.#setGesture(null);
		if (sameSnapshot(before, this.#capture())) return;
		const now = Date.now();
		const coalesce = key !== null && key === this.#lastKey && now - this.#lastTime < COALESCE_MS;
		this.#lastKey = key;
		this.#lastTime = now;
		// 새 기록을 쌓고(최대 100개), 새 조작이 있었으므로 "다시 실행" 기록은 비웁니다.
		if (!coalesce) this.#past = [...this.#past, before].slice(-HISTORY_LIMIT);
		this.#future = [];
	}

	// 조작 하나를 되돌릴 수 있게 실행합니다: 전 사진을 찍고 → 조작 → 기록.
	#transact(action: () => void, key: string | null = null) {
		const before = this.#capture();
		action();
		this.#commit(before, key);
	}

	// 점검에서 나온 오류+주의 수.
	#problemCount() {
		return this.analysis.errorCount + this.analysis.warningCount;
	}

	// 조작 안내문을 만들되, 점검 항목이 늘었으면 "점검 항목 N건 늘었습니다"를 덧붙입니다(스크린리더용).
	#announceWithProblems(message: string, before: number) {
		const after = this.#problemCount();
		this.announcement =
			after > before ? `${message}. 점검 항목 ${after - before}건 늘었습니다.` : `${message}.`;
	}

	/** 되돌리기: 기록의 마지막 사진으로 돌아가고, 지금 상태는 "다시 실행" 기록에 넣습니다. */
	undo() {
		const previous = this.#past.at(-1);
		if (!previous) return;
		this.#future = [this.#capture(), ...this.#future];
		this.#past = this.#past.slice(0, -1);
		this.#lastKey = null;
		this.#restore(previous);
		this.announcement = '되돌렸습니다.';
	}

	/** 다시 실행: 되돌렸던 사진을 다시 적용합니다. */
	redo() {
		const [next, ...rest] = this.#future;
		if (!next) return;
		this.#past = [...this.#past, this.#capture()];
		this.#future = rest;
		this.#lastKey = null;
		this.#restore(next);
		this.announcement = '다시 실행했습니다.';
	}

	/**
	 * 다른 탭에서 저장한 내용으로 바꿉니다. 화면 위치와 (남아 있으면) 선택은 그대로 두고,
	 * 되돌리면 다른 탭의 변경을 지우게 되므로 되돌리기 기록은 비웁니다.
	 */
	replaceWith(plan: PlanData) {
		this.#acceptName(plan.name);
		this.#restore({ room: plan.room, items: plan.items, underlay: plan.underlay ?? null });
		// 찍어 둔 축척 점은 이전 평면도 이미지 기준이라 버립니다.
		this.calibration = null;
		this.#past = [];
		this.#future = [];
		this.#lastKey = null;
		this.#setGesture(null);
		this.announcement = '다른 탭에서 바뀐 내용을 불러왔습니다.';
	}

	/** 물건을 선택합니다(null이면 선택 해제). */
	select(id: string | null) {
		this.selectedId = id;
	}

	/** 화면에 그 물건으로 초점을 옮기라고 요청합니다(화면이 요청을 보고 처리). */
	requestFocus(id: string | null) {
		this.focusRequest = { id };
	}

	/** 카탈로그 제품을 빈자리에 놓고 선택합니다. 점검 항목이 늘면 안내문에 알립니다. */
	addItem(catalogId: string) {
		if (!this.canAddItem) return;
		const entry = getCatalogEntry(catalogId);
		const before = this.#problemCount();
		// 겹치지 않는 빈자리를 찾습니다.
		const spot = findFreeSpot(this.room, this.items, entry);
		// 쇼핑몰에서 파는 제품은 쇼핑몰 판매가를 가격 기본값으로 씁니다.
		const price = entry.shop?.price ?? 0;
		const item = new PlacedItem({ id: createId(), catalogId, label: '', price, ...spot });
		this.#transact(() => {
			this.items.push(item);
		});
		this.selectedId = item.id;
		this.requestFocus(item.id);
		this.#announceWithProblems(`${josa(entry.name, '을', '를')} 추가했습니다`, before);
	}

	/** 물건을 복제해 (20, 20)cm 옆에 놓습니다. */
	duplicateItem(id: string) {
		const source = this.#find(id);
		if (!source || !this.canAddItem) return;
		const copy = new PlacedItem({ ...source.toData(), id: createId() });
		this.#place(copy, source.x + 20, source.y + 20);
		this.#transact(() => {
			this.items.push(copy);
		});
		this.selectedId = copy.id;
		this.requestFocus(copy.id);
		this.announcement = `${josa(source.name, '을', '를')} 복제했습니다.`;
	}

	/** 물건을 지웁니다. 지운 뒤 앞 물건에 초점을 줍니다. */
	removeItem(id: string) {
		const index = this.items.findIndex((item) => item.id === id);
		if (index < 0) return;
		const { name } = this.items[index];
		this.#transact(() => {
			this.items.splice(index, 1);
		});
		if (this.selectedId === id) this.selectedId = null;
		this.requestFocus(this.items[Math.max(0, index - 1)]?.id ?? null);
		this.announcement = `${josa(name, '을', '를')} 삭제했습니다.`;
	}

	// 물건을 (x, y)에 놓습니다. 벽 물건은 가까운 벽에 붙고(회전도 맞춤), 나머지는 방 안으로 가둡니다.
	#place(item: PlacedItem, x: number, y: number) {
		if (item.entry.layer === 'wall') {
			const spot = snapToWall(this.room, x, y, item.entry.depth, item.entry.width);
			item.x = spot.x;
			item.y = spot.y;
			item.rotation = spot.rotation;
			return;
		}
		item.x = Math.min(this.room.width, Math.max(0, x));
		item.y = Math.min(this.room.depth, Math.max(0, y));
	}

	/** 끌기가 시작될 때의 상태를 기억합니다. */
	beginGesture() {
		if (!this.#gestureStart) this.#setGesture(this.#capture());
	}

	/** 끌기가 끝나면 한 번의 조작으로 기록합니다. */
	endGesture() {
		if (this.#gestureStart) this.#commit(this.#gestureStart);
	}

	/** 끌기를 취소해 시작 전 상태로 되돌립니다(Esc). */
	cancelGesture() {
		if (!this.#gestureStart) return;
		this.#restore(this.#gestureStart);
		this.#setGesture(null);
		this.announcement = '이동을 취소했습니다.';
	}

	/** 끌기 중인지 */
	get hasGesture() {
		return this.#gesturing;
	}

	/** 포인터로 옮길 때 씁니다. 5cm 격자와 벽에 맞춥니다. */
	dragItem(id: string, x: number, y: number, snap: boolean) {
		const item = this.#find(id);
		if (!item) return;
		if (!snap) {
			this.#place(item, x, y);
			return;
		}
		// 격자에 맞춘 값을 구하고, 벽에서 8cm 안이면 물건 가장자리가 벽에 닿는 자리로 붙입니다.
		const { hx, hy } = halfExtents(item.entry, item.rotation);
		let nextX = Math.round(x / GRID_CM) * GRID_CM;
		let nextY = Math.round(y / GRID_CM) * GRID_CM;
		if (Math.abs(x - hx) < WALL_SNAP_CM) nextX = hx;
		if (Math.abs(this.room.width - hx - x) < WALL_SNAP_CM) nextX = this.room.width - hx;
		if (Math.abs(y - hy) < WALL_SNAP_CM) nextY = hy;
		if (Math.abs(this.room.depth - hy - y) < WALL_SNAP_CM) nextY = this.room.depth - hy;
		this.#place(item, nextX, nextY);
	}

	/** 끌어서 회전합니다. 맞춤 모드에서는 15° 단위로 맞춥니다. 벽 물건은 회전하지 않습니다. */
	rotateDrag(id: string, angle: number, snap: boolean) {
		const item = this.#find(id);
		if (!item || item.entry.layer === 'wall') return;
		item.rotation = normalizeAngle(snap ? Math.round(angle / 15) * 15 : Math.round(angle));
	}

	/** 방향 키로 물건을 step cm 옮기고, 어느 쪽 벽까지 몇 cm 남았는지 안내합니다. */
	nudge(id: string, direction: Direction, step: number) {
		const item = this.#find(id);
		if (!item) return;
		const before = this.#problemCount();
		const [dx, dy] = DIRECTION_VECTOR[direction];
		this.#transact(() => this.#place(item, item.x + dx * step, item.y + dy * step), `nudge:${id}`);
		const { bounds } = item;
		// 이동한 방향의 벽까지 남은 거리.
		const gap = {
			left: bounds.minX,
			right: this.room.width - bounds.maxX,
			up: bounds.minY,
			down: this.room.depth - bounds.maxY
		}[direction];
		const label = DIRECTION_LABEL[direction];
		this.#announceWithProblems(
			`${item.name}, ${label}으로 ${step}cm 이동. ${label} 벽까지 ${Math.round(gap)}cm`,
			before
		);
	}

	/** 물건을 delta도 돌립니다(키보드용). */
	rotate(id: string, delta: number) {
		const item = this.#find(id);
		if (!item || item.entry.layer === 'wall') return;
		const before = this.#problemCount();
		this.#transact(() => {
			item.rotation = normalizeAngle(item.rotation + delta);
		}, `rotate:${id}`);
		this.#announceWithProblems(`${item.name}, ${item.rotation}도로 회전`, before);
	}

	/** 입력란으로 x 또는 y 위치를 바꿉니다. */
	setPosition(id: string, axis: 'x' | 'y', value: number) {
		const item = this.#find(id);
		if (!item) return;
		this.#transact(() =>
			this.#place(item, axis === 'x' ? value : item.x, axis === 'y' ? value : item.y)
		);
	}

	/** 입력란으로 회전각을 바꿉니다. */
	setRotation(id: string, value: number) {
		const item = this.#find(id);
		if (!item || item.entry.layer === 'wall') return;
		this.#transact(() => {
			item.rotation = normalizeAngle(value);
		});
	}

	/** 규격(크기·전력 등) 하나를 허용 범위로 맞춰 바꿉니다. 벽 물건은 크기가 바뀌므로 벽에 다시 붙입니다. */
	setSpec(id: string, key: SpecKey, value: number) {
		const item = this.#find(id);
		if (!item) return;
		const { min, max } = SPEC_LIMITS[key];
		this.#transact(() => {
			item.specs[key] = Math.min(max, Math.max(min, value));
			if (item.entry.layer === 'wall') this.#place(item, item.x, item.y);
		});
		this.announcement = `${item.name} 규격을 바꿨습니다.`;
	}

	/** 규격을 카탈로그 기본값으로 되돌립니다. */
	resetSpecs(id: string) {
		const item = this.#find(id);
		if (!item) return;
		this.#transact(() => {
			item.specs = {};
			if (item.entry.layer === 'wall') this.#place(item, item.x, item.y);
		});
		this.announcement = `${item.name} 규격을 기본값으로 되돌렸습니다.`;
	}

	/** 가격(원)을 바꿉니다. */
	setPrice(id: string, value: number) {
		const item = this.#find(id);
		if (!item) return;
		this.#transact(() => {
			item.price = value;
		});
	}

	/** 이름을 바꿉니다(40자까지, 같은 물건의 연속 입력은 한 번으로 묶음). */
	setLabel(id: string, value: string) {
		const item = this.#find(id);
		if (!item) return;
		this.#transact(() => {
			item.label = value.slice(0, 40);
		}, `label:${id}`);
	}

	/** 방 모양이 바뀐 뒤 잘라 낸 모서리, 문, 콘센트를 벽 안으로 맞춥니다. */
	#fitToRoom() {
		for (const cutout of this.room.cutouts ?? []) this.#clampCutout(cutout);
		for (const opening of this.room.openings) this.#clampOpening(opening);
		for (const item of this.items) {
			if (item.entry.layer === 'wall') this.#place(item, item.x, item.y);
		}
	}

	// 잘라 낸 크기를 허용 범위 안으로 맞춥니다.
	#clampCutout(cutout: Cutout) {
		const limits = cutoutLimits(this.room, cutout.corner);
		cutout.width = Math.max(limits.min, Math.min(limits.maxWidth, cutout.width));
		cutout.depth = Math.max(limits.min, Math.min(limits.maxDepth, cutout.depth));
	}

	/** 방 너비·깊이를 허용 범위로 맞춰 바꾸고, 그에 맞게 모서리·문·벽 물건을 조정합니다. */
	setRoomSize(axis: 'width' | 'depth', value: number) {
		const size = Math.min(ROOM_LIMITS.max, Math.max(ROOM_LIMITS.min, value));
		this.#transact(() => {
			this.room[axis] = size;
			this.#fitToRoom();
		});
	}

	// 아직 자르지 않은 모서리 목록입니다.
	readonly freeCorners = $derived(
		CORNERS.filter((corner) => !this.room.cutouts?.some((cutout) => cutout.corner === corner))
	);

	/** 비어 있는 첫 모서리를 120×100cm 이내로 잘라 냅니다. 방이 너무 작으면 안내만 합니다. */
	addCutout() {
		const [corner] = this.freeCorners;
		if (!corner) return;
		const limits = cutoutLimits(this.room, corner);
		if (limits.maxWidth < limits.min || limits.maxDepth < limits.min) {
			this.announcement = '방이 작아 모서리를 더 잘라 낼 수 없습니다.';
			return;
		}
		this.#transact(() => {
			this.room.cutouts = [
				...(this.room.cutouts ?? []),
				{
					id: createId(),
					corner,
					width: Math.min(120, limits.maxWidth),
					depth: Math.min(100, limits.maxDepth)
				}
			];
			this.#fitToRoom();
		});
		this.announcement = '모서리를 잘라 냈습니다.';
	}

	/** 잘라 낸 모서리의 크기·위치를 바꿉니다. */
	updateCutout(id: string, patch: Partial<Omit<Cutout, 'id'>>) {
		const cutout = this.room.cutouts?.find((candidate) => candidate.id === id);
		if (!cutout) return;
		this.#transact(() => {
			Object.assign(cutout, patch);
			this.#fitToRoom();
		});
	}

	/** 잘라 낸 모서리를 없애 원래 모양으로 되돌립니다. */
	removeCutout(id: string) {
		this.#transact(() => {
			this.room.cutouts = this.room.cutouts?.filter((cutout) => cutout.id !== id);
			this.#fitToRoom();
		});
		this.announcement = '잘라 낸 모서리를 되돌렸습니다.';
	}

	/** 평면도 이미지를 올립니다. 처음 축척은 방 너비에 맞추고 불투명도는 0.6으로 둡니다. */
	setUnderlay(image: Pick<Underlay, 'src' | 'pixelWidth' | 'pixelHeight'>) {
		this.#transact(() => {
			this.underlay = {
				...image,
				x: 0,
				y: 0,
				cmPerPixel: this.room.width / image.pixelWidth,
				opacity: 0.6
			};
		});
		this.announcement = '평면도 이미지를 올렸습니다. 실제 길이에 맞게 축척을 조정해 주세요.';
	}

	/** 이미지의 위치·축척·불투명도를 바꿉니다. */
	updateUnderlay(patch: Partial<Pick<Underlay, 'x' | 'y' | 'cmPerPixel' | 'opacity'>>) {
		if (!this.underlay) return;
		const next = { ...this.underlay, ...patch };
		this.#transact(() => {
			this.underlay = next;
		});
	}

	/** 평면도 이미지를 지웁니다. */
	removeUnderlay() {
		this.calibration = null;
		this.#transact(() => {
			this.underlay = null;
		});
		this.announcement = '평면도 이미지를 삭제했습니다.';
	}

	/** 축척 맞추기를 시작합니다(도면에서 길이를 아는 두 점을 차례로 찍음). */
	startCalibration() {
		this.calibration = { points: [] };
		this.announcement = '도면에서 길이를 아는 두 점을 차례로 눌러 주세요.';
	}

	/** 축척 맞추기 점을 찍습니다(최대 두 개). */
	addCalibrationPoint(point: Point) {
		if (!this.calibration || this.calibration.points.length >= 2) return;
		const points = [...this.calibration.points, point];
		this.calibration = { points };
		if (points.length === 1) this.announcement = '두 번째 점을 눌러 주세요.';
	}

	/** 축척 맞추기를 취소합니다. */
	cancelCalibration() {
		this.calibration = null;
		this.announcement = '축척 맞추기를 취소했습니다.';
	}

	/** 첫 번째 점을 고정하고 두 점 사이가 실제 길이가 되도록 이미지를 늘립니다. */
	applyCalibration(realCm: number) {
		const [a, b] = this.calibration?.points ?? [];
		const image = this.underlay;
		this.calibration = null;
		if (!a || !b || !image) return;
		// 두 점 사이의 화면 길이와 실제 길이의 비율만큼 이미지를 늘리고, 첫 점이 제자리에 있도록 위치를 보정합니다.
		const measured = distance(a, b);
		if (measured <= 0 || realCm <= 0) return;
		const ratio = realCm / measured;
		this.updateUnderlay({
			cmPerPixel: image.cmPerPixel * ratio,
			x: a.x - (a.x - image.x) * ratio,
			y: a.y - (a.y - image.y) * ratio
		});
		this.announcement = '축척을 맞췄습니다.';
	}

	// 문·창문 폭과 위치를 벽 구간 안으로 맞춥니다(폭은 최소 30cm).
	#clampOpening(opening: Opening) {
		const { start, end } = wallRange(this.room, opening.wall);
		opening.width = Math.min(end - start, Math.max(30, opening.width));
		opening.offset = Math.min(end - opening.width, Math.max(start, opening.offset));
	}

	/** 문(남쪽 벽, 90cm) 또는 창문(북쪽 벽, 120cm)을 추가합니다. */
	addOpening(kind: Opening['kind']) {
		if (!this.canAddOpening) return;
		this.#transact(() => {
			this.room.openings.push({
				id: createId(),
				kind,
				wall: kind === 'door' ? 'south' : 'north',
				offset: 20,
				width: kind === 'door' ? 90 : 120,
				hinge: 'start'
			});
			const added = this.room.openings[this.room.openings.length - 1];
			this.#clampOpening(added);
		});
		this.announcement = kind === 'door' ? '문을 추가했습니다.' : '창문을 추가했습니다.';
	}

	/** 문·창문의 벽·위치·폭·경첩을 바꿉니다. */
	updateOpening(id: string, patch: Partial<Omit<Opening, 'id' | 'kind'>>) {
		const opening = this.room.openings.find((candidate) => candidate.id === id);
		if (!opening) return;
		this.#transact(() => {
			Object.assign(opening, patch);
			this.#clampOpening(opening);
		});
	}

	/** 문·창문을 지웁니다. */
	removeOpening(id: string) {
		this.#transact(() => {
			this.room.openings = this.room.openings.filter((opening) => opening.id !== id);
		});
		this.announcement = '문 또는 창문을 삭제했습니다.';
	}
}
