<script lang="ts">
	// 도면(SVG) 위의 물건 하나입니다. 그림·선택 표시·회전 손잡이·이름을 그리고, 포인터와 키보드 조작을 부모(FloorPlan)에 넘깁니다.
	import { localToWorld } from '#shared/lib/geometry';
	import { ItemGlyph } from '#entities/plan';
	import type { PlacedItem } from '../model/placed-item.svelte';

	interface Props {
		item: PlacedItem;
		/** 1cm당 화면 픽셀 */
		scale: number;
		/** 선택됐는지 / 점검에서 문제로 지목됐는지 */
		selected: boolean;
		warned: boolean;
		/** 위에 다른 물건이 놓여 이름을 그리면 겹치는 경우 */
		hideLabel?: boolean;
		onpointerdown: (event: PointerEvent, item: PlacedItem) => void;
		onrotatestart: (event: PointerEvent, item: PlacedItem) => void;
		onkeydown: (event: KeyboardEvent, item: PlacedItem) => void;
		onfocus: (item: PlacedItem) => void;
	}

	let {
		item,
		scale,
		selected,
		warned,
		hideLabel = false,
		onpointerdown,
		onrotatestart,
		onkeydown,
		onfocus
	}: Props = $props();

	/** 작은 물건도 포인터로 잡을 수 있게 화면 기준 28px 이상의 영역을 둡니다. */
	const MIN_TARGET_PX = 28;
	const hitWidth = $derived(Math.max(item.entry.width, MIN_TARGET_PX / scale));
	const hitDepth = $derived(Math.max(item.entry.depth, MIN_TARGET_PX / scale));

	// 스크린리더가 읽을 설명: 이름·크기·위치·회전·점검 필요 여부.
	const description = $derived(
		`${item.name}, 가로 ${item.entry.width}, 세로 ${item.entry.depth}, X ${Math.round(item.x)}, Y ${Math.round(item.y)}, 회전 ${item.rotation}도${warned ? ', 점검 필요' : ''}`
	);
	// 이름을 그릴지: 화면에서 충분히 크고(64×22px 이상) 벽 물건이 아닐 때만(글자가 넘치는 것을 막음).
	const showLabel = $derived(
		!hideLabel &&
			item.entry.width * scale >= 64 &&
			item.entry.depth * scale >= 22 &&
			item.entry.layer !== 'wall'
	);
	/** 책상과 TV장은 위에 놓인 물건을 가리지 않게 이름을 앞쪽 가장자리로 내립니다. */
	const labelPoint = $derived(
		item.entry.kind === 'desk' || item.entry.kind === 'stand'
			? localToWorld(item.rect, 0, item.entry.depth * 0.32)
			: { x: item.x, y: item.y }
	);
	// 회전 손잡이는 선택된 물건에만, 벽 물건은 회전하지 않으므로 제외합니다.
	const canRotate = $derived(selected && item.entry.layer !== 'wall');
	// 선택 표시(모서리 꺾쇠)의 길이와 물건과의 간격을 화면 픽셀로 정하고 cm로 바꿔 씁니다.
	const CROP_PX = 10;
	const GAP_PX = 6;
	const crop = $derived(CROP_PX / scale);
	const gap = $derived(GAP_PX / scale);
	const hw = $derived(item.entry.width / 2 + gap);
	const hd = $derived(item.entry.depth / 2 + gap);
	// 회전 손잡이는 물건 위쪽 가장자리에서 22px 위에 둡니다.
	const handleY = $derived(-hd - 22 / scale);
</script>

<!-- 물건 전체를 하나의 버튼(role=button)으로 노출해 키보드 초점과 스크린리더 설명을 줍니다. 좌표는 물건 중심 기준으로 옮기고 돌립니다. -->
<g
	class="item"
	class:selected
	class:warned
	transform={`translate(${item.x} ${item.y}) rotate(${item.rotation})`}
	role="button"
	tabindex="0"
	aria-label={description}
	aria-pressed={selected}
	data-item-id={item.id}
	onpointerdown={(event) => onpointerdown(event, item)}
	onkeydown={(event) => onkeydown(event, item)}
	onfocus={() => onfocus(item)}
>
	<!-- 눈에 안 보이는 넓은 클릭 영역 -->
	<rect class="hit" x={-hitWidth / 2} y={-hitDepth / 2} width={hitWidth} height={hitDepth} />
	<ItemGlyph entry={item.entry} />
	<!-- 키보드 초점이 있을 때만 보이는 외곽선(:focus-visible) -->
	<rect class="focus-ring" x={-hw} y={-hd} width={hw * 2} height={hd * 2} rx={4 / scale} />
	<!-- 선택하면 네 모서리에 꺾쇠를 그립니다. -->
	{#if selected}
		<path
			class="crop"
			d={`M${-hw} ${-hd + crop}V${-hd}H${-hw + crop}M${hw - crop} ${-hd}H${hw}V${-hd + crop}M${hw} ${hd - crop}V${hd}H${hw - crop}M${-hw + crop} ${hd}H${-hw}V${hd - crop}`}
		/>
	{/if}
	<!-- 회전 손잡이: 줄기와 잡는 영역(보이지 않는 큰 원), 보이는 작은 원입니다. -->
	{#if canRotate}
		<line class="stem" x1="0" y1={-hd} x2="0" y2={handleY} />
		<!-- 회전은 도구 막대의 버튼, 숫자 입력, R 키로도 할 수 있습니다. -->
		<circle
			class="handle-hit"
			cx="0"
			cy={handleY}
			r={16 / scale}
			role="presentation"
			onpointerdown={(event) => onrotatestart(event, item)}
		/>
		<circle class="handle" cx="0" cy={handleY} r={5 / scale} />
	{/if}
</g>
<!-- 이름 글자는 물건 회전과 상관없이 똑바로 보이도록 그룹 밖에 그립니다. -->
{#if showLabel}
	<text class="name" x={labelPoint.x} y={labelPoint.y} font-size={11 / scale}>{item.name}</text>
{/if}

<style>
	/* 선택 색(진한 강조색)·점검 필요(옅은 강조색 채움)·초점 외곽선을 상태별로 나눕니다. outline은 지우되 :focus-visible 외곽선을 따로 보여 줍니다. */

	.item {
		color: var(--ink);
		cursor: grab;
		outline: none;
	}

	.item.warned {
		--item-fill: color-mix(in srgb, var(--accent) 16%, var(--paper));
	}

	.item.selected {
		color: var(--accent-deep);
	}

	.hit {
		fill: transparent;
	}

	.focus-ring {
		display: none;
		fill: none;
		stroke: var(--ink);
		stroke-width: 2;
		vector-effect: non-scaling-stroke;
	}

	.item:focus-visible .focus-ring {
		display: block;
	}

	.crop,
	.stem {
		fill: none;
		stroke: var(--accent-deep);
		stroke-width: 1.5;
		vector-effect: non-scaling-stroke;
	}

	.handle-hit {
		fill: transparent;
		cursor: crosshair;
	}

	.handle {
		fill: var(--accent);
		stroke: var(--paper);
		stroke-width: 2;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}

	.name {
		fill: var(--ink);
		font-family: var(--font-mono);
		text-anchor: middle;
		dominant-baseline: central;
		paint-order: stroke;
		stroke: var(--paper);
		stroke-width: 3px;
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}
</style>
