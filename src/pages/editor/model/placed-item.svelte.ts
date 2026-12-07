// 방에 놓인 물건 하나의 "살아 있는 상태"입니다. 값이 바뀌면 그 값을 쓰는 화면·계산만 다시 돌도록
// Svelte의 $state(바뀌는 값)와 $derived(그 값에서 계산되는 값)를 씁니다.
import { boundsOf, corners, type RotatedRect } from '#shared/lib/geometry';
import { resolveEntry, type CatalogEntry, type ItemData, type ItemSpecs } from '#entities/plan';

/** 물건 하나의 상태입니다. 좌표가 바뀌면 이 물건을 쓰는 값만 다시 계산됩니다. */
export class PlacedItem implements ItemData {
	/** 바뀌지 않는 값: 물건 id와 카탈로그 항목 id */
	readonly id: string;
	readonly catalogId: string;
	/** 사용자가 바꾼 규격(없으면 카탈로그 기본값을 씁니다). */
	specs = $state<ItemSpecs>({});
	/** 카탈로그 항목에 사용자 규격을 반영한 최종 항목입니다. 규격이 바뀌면 다시 계산됩니다. */
	readonly entry: CatalogEntry = $derived.by(() =>
		resolveEntry({ catalogId: this.catalogId, specs: this.specs })
	);
	/** 사용자가 붙인 이름, 위치(cm)·회전(°)·가격(원) */
	label = $state('');
	x = $state(0);
	y = $state(0);
	rotation = $state(0);
	price = $state(0);

	/** 화면에 보일 이름: 사용자가 붙인 이름이 있으면 그것, 없으면 카탈로그 이름 */
	readonly name = $derived.by(() => this.label || this.entry.name);
	/** 위치·크기·회전을 묶은 회전 사각형(겹침·그리기 계산에 씀) */
	readonly rect: RotatedRect = $derived.by(() => ({
		cx: this.x,
		cy: this.y,
		width: this.entry.width,
		depth: this.entry.depth,
		rotation: this.rotation
	}));
	/** 회전을 반영해 물건을 감싸는 가장 작은 네모 */
	readonly bounds = $derived(boundsOf(corners(this.rect)));

	// 저장된 데이터(ItemData)에서 상태를 만듭니다. specs는 복사해서 원본과 분리합니다.
	constructor(data: ItemData) {
		this.id = data.id;
		this.catalogId = data.catalogId;
		this.specs = { ...data.specs };
		this.label = data.label;
		this.x = data.x;
		this.y = data.y;
		this.rotation = data.rotation;
		this.price = data.price;
	}

	/** 저장·되돌리기용 평범한 객체로 바꿉니다. 규격이 있을 때만 specs를 넣고, $state.snapshot으로 반응형을 풉니다. */
	toData(): ItemData {
		return {
			id: this.id,
			catalogId: this.catalogId,
			label: this.label,
			x: this.x,
			y: this.y,
			rotation: this.rotation,
			price: this.price,
			...(Object.keys(this.specs).length > 0 ? { specs: $state.snapshot(this.specs) } : {})
		};
	}
}
