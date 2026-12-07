<script lang="ts">
	// X-ray(투시) 표시입니다. 배치도 위에 치수, 문이 열리는 영역, 의자 뒤 여유, TV 시청 거리, 전원 선을 겹쳐 그립니다.
	// 좌표는 방 기준 cm이고, 글자·여백은 화면 픽셀로 맞추려고 scale(1cm당 픽셀)로 나눠 씁니다.
	import { boundsOf, corners, localToWorld, type Point } from '#shared/lib/geometry';
	import { CHAIR_CLEARANCE_CM, viewingRange } from '../model/analysis';
	import { resolveEntry } from '../model/catalog';
	import { openingGeometry, roomOutline } from '../model/room';
	import type { Connection, ItemData, RoomData } from '../model/types';

	interface Props {
		room: RoomData;
		items: readonly ItemData[];
		connections: readonly Connection[];
		/** 1cm당 화면 픽셀 */
		/** 1cm당 화면 픽셀 */
		scale: number;
	}

	let { room, items, connections, scale }: Props = $props();

	// 같은 화면에 여러 개가 있어도 겹치지 않는 고유 id입니다(clipPath 연결용).
	const clipId = $props.id();
	// TV 시청 영역의 좌우 펼침 각도입니다(가운데에서 좌우 35°).
	const SECTOR_DEGREES = 35;
	// 전원 선이 이 길이(px)보다 짧으면 길이 글자를 생략합니다(짧은 경고 선은 예외).
	const MIN_CABLE_LABEL_PX = 72;
	// 화면 픽셀 길이를 cm로 바꿉니다(글자·여백이 배율에 상관없이 같은 크기로 보이게).
	const px = (value: number) => value / scale;
	const fontSize = $derived(px(11));

	// 물건마다 카탈로그 정보(규격 반영)와 회전 사각형·꼭짓점을 계산해 둡니다.
	const resolved = $derived(
		items.map((item) => {
			const entry = resolveEntry(item);
			const rect = {
				cx: item.x,
				cy: item.y,
				width: entry.width,
				depth: entry.depth,
				rotation: item.rotation
			};
			return { item, entry, rect, polygon: corners(rect) };
		})
	);
	// id로 물건을 바로 찾는 표입니다(전원 선 양 끝을 찾을 때 씀).
	const byId = $derived(new Map(resolved.map((entry) => [entry.item.id, entry])));

	// 꼭짓점 목록을 SVG polygon의 points 값("x,y x,y …")으로 바꿉니다.
	const pointsAttr = (points: Point[]) => points.map((p) => `${p.x},${p.y}`).join(' ');

	// 문이 열리는 영역(정사각형)만 모읍니다. 창문은 열리지 않으므로 뺍니다.
	const doors = $derived(
		room.openings
			.filter((opening) => opening.kind === 'door')
			.map((opening) => ({ id: opening.id, swing: openingGeometry(room, opening).swing }))
	);

	// 의자마다 뒤쪽 여유 공간(권장 60cm) 띠의 꼭짓점과 글자 위치를 계산합니다.
	const clearances = $derived(
		resolved
			.filter(({ entry }) => entry.kind === 'chair')
			.map(({ item, entry, rect }) => {
				const hw = entry.width / 2;
				const near = entry.depth / 2;
				// 의자 뒷면(near)에서 권장 여유(60cm)만큼 더 간 곳이 띠의 끝입니다.
				const far = near + CHAIR_CLEARANCE_CM;
				return {
					id: item.id,
					polygon: [
						localToWorld(rect, -hw, near),
						localToWorld(rect, hw, near),
						localToWorld(rect, hw, far),
						localToWorld(rect, -hw, far)
					],
					label: localToWorld(rect, 0, near + CHAIR_CLEARANCE_CM / 2)
				};
			})
	);

	// TV마다 권장 시청 거리 범위를 부채꼴(안쪽 호~바깥쪽 호) 경로로 만듭니다.
	const viewing = $derived(
		resolved
			.filter(({ entry }) => entry.kind === 'tv')
			.map(({ item, entry, rect }) => {
				// 화면 크기로 가까운 거리(min)와 먼 거리(max)를 구합니다.
				const range = viewingRange(entry.diagonalInch ?? 0);
				// TV 정면이 향하는 방향(각도)을 구해 부채꼴의 가운데로 삼습니다.
				const front = localToWorld(rect, 0, 1);
				const center = Math.atan2(front.y - rect.cy, front.x - rect.cx);
				const spread = (SECTOR_DEGREES * Math.PI) / 180;
				// 중심에서 radius만큼, angle 방향으로 간 점을 돌려줍니다.
				const at = (radius: number, angle: number): Point => ({
					x: rect.cx + radius * Math.cos(angle),
					y: rect.cy + radius * Math.sin(angle)
				});
				// 부채꼴의 네 꼭짓점: 안쪽 호의 양 끝(a, b)과 바깥쪽 호의 양 끝(c, d).
				const a = at(range.min, center - spread);
				const b = at(range.min, center + spread);
				const c = at(range.max, center + spread);
				const d = at(range.max, center - spread);
				return {
					id: item.id,
					// 경로: 안쪽 호 → 옆 변 → 바깥쪽 호(반대 방향) → 닫기.
					path: `M${a.x} ${a.y}A${range.min} ${range.min} 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A${range.max} ${range.max} 0 0 0 ${d.x} ${d.y}Z`,
					label: at((range.min + range.max) / 2, center - spread * 0.62),
					text: `${range.min}~${range.max}cm`
				};
			})
	);

	// 전원 연결마다 양 끝 물건의 중심을 이은 선과 길이를 만듭니다. 물건을 못 찾으면 건너뜁니다.
	const cables = $derived(
		connections.flatMap((connection) => {
			const from = byId.get(connection.fromId);
			const to = byId.get(connection.toId);
			if (!from || !to) return [];
			return [
				{
					key: `${connection.fromId}-${connection.toId}`,
					short: connection.tooShort,
					length: Math.round(connection.length),
					x1: from.item.x,
					y1: from.item.y,
					x2: to.item.x,
					y2: to.item.y
				}
			];
		})
	);

	const labels = $derived(
		resolved
			.filter(({ entry, polygon }) => {
				// 장·배선·벽 물건과, 화면에서 너무 작은(44px 미만) 물건에는 치수 글자를 달지 않습니다.
				if (entry.kind === 'stand' || entry.layer === 'cable' || entry.layer === 'wall')
					return false;
				const bounds = boundsOf(polygon);
				return (bounds.maxX - bounds.minX) * scale >= 44;
			})
			.map(({ item, entry, rect }) => {
				// 책상 위 물건과 겹치지 않게 앞쪽 가장자리에 씁니다.
				const anchor =
					entry.kind === 'desk'
						? localToWorld(rect, 0, entry.depth * 0.32)
						: { x: item.x, y: item.y };
				return {
					id: item.id,
					x: anchor.x,
					y: anchor.y + px(13),
					text: `${entry.width}×${entry.depth}`
				};
			})
	);
</script>

<!-- 전체 겹침 막: 클릭은 아래로 통과시키고(pointer-events 없음), 스크린리더에는 숨깁니다(점검 목록이 같은 내용을 글로 알려 줌). -->
<g class="xray" aria-hidden="true" font-size={fontSize} data-testid="xray-overlay">
	<!-- 시청 부채꼴이 방 밖으로 나가지 않도록 방 윤곽으로 자릅니다. -->
	<clipPath id={clipId}><polygon points={pointsAttr(roomOutline(room))} /></clipPath>

	<g clip-path={`url(#${clipId})`}>
		{#each viewing as sector (sector.id)}
			<path class="zone" d={sector.path} />
		{/each}
	</g>
	<!-- 구역 표시: 문 열림 영역, 의자 뒤 여유(점선)를 칠해 보여 줍니다. -->
	{#each doors as door (door.id)}
		<polygon class="zone" points={pointsAttr(door.swing)} />
	{/each}
	{#each clearances as zone (zone.id)}
		<polygon class="zone dashed" points={pointsAttr(zone.polygon)} />
	{/each}

	<!-- 모든 물건의 점선 윤곽 -->
	{#each resolved as { item, polygon } (item.id)}
		<polygon class="outline" points={pointsAttr(polygon)} />
	{/each}

	<!-- 전원 선과 길이: 케이블이 모자란 선은 강조색으로 그립니다. -->
	{#each cables as cable (cable.key)}
		<line
			class="cable"
			class:short={cable.short}
			x1={cable.x1}
			y1={cable.y1}
			x2={cable.x2}
			y2={cable.y2}
		/>
		{#if cable.short || cable.length * scale >= MIN_CABLE_LABEL_PX}
			<text
				class="value"
				class:short={cable.short}
				x={(cable.x1 + cable.x2) / 2}
				y={(cable.y1 + cable.y2) / 2}
			>
				{cable.length}cm
			</text>
		{/if}
	{/each}

	<!-- 치수 글자: 물건 크기, 의자 여유(60), TV 시청 거리 -->
	{#each labels as label (label.id)}
		<text class="value" x={label.x} y={label.y}>{label.text}</text>
	{/each}
	{#each clearances as zone (zone.id)}
		<text class="value" x={zone.label.x} y={zone.label.y}>{CHAIR_CLEARANCE_CM}</text>
	{/each}
	{#each viewing as sector (sector.id)}
		<text class="value" x={sector.label.x} y={sector.label.y}>{sector.text}</text>
	{/each}

	<!-- 방 전체의 가로·세로 치수선과 글자 -->
	<g class="room-size">
		<path
			d={`M0 ${px(-14)}H${room.width}M0 ${px(-18)}V${px(-10)}M${room.width} ${px(-18)}V${px(-10)}`}
		/>
		<path
			d={`M${px(-14)} 0V${room.depth}M${px(-18)} 0H${px(-10)}M${px(-18)} ${room.depth}H${px(-10)}`}
		/>
		<text class="value" x={room.width / 2} y={px(-14)}>{room.width}cm</text>
		<text class="value" x={px(-14)} y={room.depth / 2}>{room.depth}cm</text>
	</g>
</g>

<style>
	/* 선 굵기는 확대해도 일정하게 두고, 구역은 강조색을 옅게 칠합니다. */

	.xray {
		pointer-events: none;
	}

	.xray :global(*) {
		vector-effect: non-scaling-stroke;
	}

	.zone {
		fill: var(--accent);
		fill-opacity: 0.14;
		stroke: var(--accent);
		stroke-width: 1;
	}

	.zone.dashed {
		stroke-dasharray: 3 4;
	}

	.outline {
		fill: none;
		stroke: var(--steel);
		stroke-width: 1;
		stroke-dasharray: 2 3;
	}

	.room-size path {
		fill: none;
		stroke: var(--ink);
		stroke-width: 1;
	}

	.cable {
		stroke: var(--ink-2);
		stroke-width: 1;
		stroke-dasharray: 5 4;
	}

	.cable.short {
		stroke: var(--accent);
		stroke-width: 1.5;
	}

	.value {
		fill: var(--ink);
		font-family: var(--font-mono);
		font-variant-numeric: tabular-nums;
		text-anchor: middle;
		dominant-baseline: central;
		paint-order: stroke;
		stroke: var(--paper);
		stroke-width: 3px;
	}

	.value.short {
		fill: var(--accent-deep);
	}
</style>
