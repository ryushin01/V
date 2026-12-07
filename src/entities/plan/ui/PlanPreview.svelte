<script lang="ts">
	// 배치도 미리보기입니다. 목록 카드·공유 화면·그림 저장에서 읽기 전용으로 방과 물건을 그립니다.
	import { corners, localToWorld, pointInConvex } from '#shared/lib/geometry';
	import { analyzePlan } from '../model/analysis';
	import { LAYER_ORDER, resolveEntry } from '../model/catalog';
	import type { PlanData } from '../model/types';
	import ItemGlyph from './ItemGlyph.svelte';
	import RoomOutline from './RoomOutline.svelte';
	import XrayOverlay from './XrayOverlay.svelte';

	/** label을 비우면 옆 글자로 설명되는 장식 그림으로 처리합니다. */
	let {
		plan,
		label = '',
		xray = false,
		names = false,
		margin = 8
	}: {
		plan: PlanData;
		label?: string;
		xray?: boolean;
		/** 방 둘레에 둘 여백(cm). 그림 저장은 X-ray 치수가 잘리지 않게 넓힙니다. */
		margin?: number;
		/** 물건 이름을 함께 그립니다(그림 저장). 편집 화면과 같은 규칙으로, 작아서 글자가 넘치는 물건은 뺍니다. */
		names?: boolean;
	} = $props();

	// 그려진 SVG의 실제 크기(px)입니다. 글자 크기를 화면 배율에 맞추는 데 씁니다.
	let width = $state(0);
	let height = $state(0);
	/** SVG는 viewBox 비율을 유지하므로 가로·세로 중 작은 배율로 그려집니다. */
	const scale = $derived(
		width > 0 && height > 0
			? Math.min(width / (plan.room.width + margin * 2), height / (plan.room.depth + margin * 2))
			: 1
	);
	// X-ray일 때만 전원 연결선을 계산합니다(점검은 비용이 있어 필요할 때만).
	const connections = $derived(xray ? analyzePlan(plan.room, plan.items).connections : []);

	// 물건을 층 순서(바닥 → 위 물건)로 정렬해, 위에 놓이는 것이 나중에 그려지게 합니다.
	const items = $derived(
		plan.items
			.map((item) => ({ item, entry: resolveEntry(item) }))
			.sort((a, b) => LAYER_ORDER[a.entry.layer] - LAYER_ORDER[b.entry.layer])
	);
	/**
	 * 편집 화면과 같은 규칙입니다. 책상과 TV장은 위에 놓인 물건을 가리지 않게 이름을 앞쪽 가장자리로 내리고,
	 * 위에 물건이 있는 TV장은 이름을 생략합니다.
	 */
	const labels = $derived.by(() => {
		// 이름을 그리지 않는 경우(대부분)는 계산을 건너뜁니다.
		if (!names) return [];
		// 물건의 위치·크기·회전을 한 덩어리 사각형으로 묶습니다.
		const rectOf = (item: PlanData['items'][number], entry: (typeof items)[number]['entry']) => ({
			cx: item.x,
			cy: item.y,
			width: entry.width,
			depth: entry.depth,
			rotation: item.rotation
		});
		// 장(스탠드) 위에 다른 물건이 올라가 있는지 봅니다.
		const occupied = (stand: (typeof items)[number]) => {
			const polygon = corners(rectOf(stand.item, stand.entry));
			// 이름을 달 물건: 벽 물건이 아니고, 화면에서 충분히 큰(64×22px 이상) 것만. 물건이 올라간 TV장은 뺍니다.
			return items.some(
				({ item, entry }) => entry.layer === 'surface' && pointInConvex(item, polygon)
			);
		};
		return items
			.filter(
				(candidate) =>
					candidate.entry.layer !== 'wall' &&
					candidate.entry.width * scale >= 64 &&
					candidate.entry.depth * scale >= 22 &&
					!(candidate.entry.kind === 'stand' && occupied(candidate))
			)
			.map(({ item, entry }) => {
				const rect = rectOf(item, entry);
				// 책상·장은 이름을 앞쪽으로 내려 위에 놓인 물건을 가리지 않게 하고, 나머지는 중심에 둡니다.
				const at =
					entry.kind === 'desk' || entry.kind === 'stand'
						? localToWorld(rect, 0, entry.depth * 0.32)
						: { x: item.x, y: item.y };
				return { id: item.id, text: item.label || entry.name, ...at };
			});
	});
</script>

<!-- viewBox에 여백(margin)을 더해 방 둘레에 숨 쉴 공간을 둡니다. 이름(label)이 있으면 그림(img)으로, 없으면 장식으로 처리합니다. -->
<svg
	class="preview"
	viewBox={`${-margin} ${-margin} ${plan.room.width + margin * 2} ${plan.room.depth + margin * 2}`}
	role={label ? 'img' : undefined}
	aria-label={label || undefined}
	aria-hidden={label ? undefined : 'true'}
	bind:clientWidth={width}
	bind:clientHeight={height}
>
	<!-- 방 → 물건(층 순서) → 이름 → X-ray 표시 순서로 겹쳐 그립니다. -->
	<RoomOutline room={plan.room} />
	{#each items as { item, entry } (item.id)}
		<g transform={`translate(${item.x} ${item.y}) rotate(${item.rotation})`}>
			<ItemGlyph {entry} />
		</g>
	{/each}
	{#each labels as label (label.id)}
		<text class="name" x={label.x} y={label.y} font-size={11 / scale}>{label.text}</text>
	{/each}
	{#if xray}
		<XrayOverlay room={plan.room} items={plan.items} {connections} {scale} />
	{/if}
</svg>

<style>
	/* 이름 글자는 종이색 테두리를 둘러 물건 선 위에서도 읽히게 합니다. */

	.name {
		fill: var(--ink);
		font-family: var(--font-mono);
		text-anchor: middle;
		dominant-baseline: central;
		paint-order: stroke;
		stroke: var(--paper);
		stroke-width: 3px;
		vector-effect: non-scaling-stroke;
	}

	.preview {
		display: block;
		width: 100%;
		height: 100%;
		color: var(--ink);
		overflow: visible;
	}
</style>
