<script lang="ts">
	// 방의 바닥·벽·문·창문을 그립니다. 좌표 단위는 cm이고 SVG 안에서 쓰입니다.
	import { openingGeometry, roomOutline } from '../model/room';
	import type { RoomData } from '../model/types';

	let { room }: { room: RoomData } = $props();

	// 방 윤곽 꼭짓점을 SVG polygon이 읽는 "x,y x,y …" 글자로 바꿉니다.
	const outline = $derived(
		roomOutline(room)
			.map((p) => `${p.x},${p.y}`)
			.join(' ')
	);
	// 문·창문마다 그릴 점과, 문이 열리는 호(arc) 경로를 미리 계산합니다.
	const openings = $derived(
		room.openings.map((opening) => {
			const geometry = openingGeometry(room, opening);
			const { hinge, free, leafEnd } = geometry;
			// 외적(cross product)의 부호로 문이 열리는 호의 방향(시계/반시계)을 정합니다.
			const cross =
				(leafEnd.x - hinge.x) * (free.y - hinge.y) - (leafEnd.y - hinge.y) * (free.x - hinge.x);
			return {
				opening,
				geometry,
				// 호 경로: 문짝 끝에서 자유 끝까지 문 너비 반지름으로 그립니다.
				arc: `M${leafEnd.x} ${leafEnd.y}A${opening.width} ${opening.width} 0 0 ${cross > 0 ? 1 : 0} ${free.x} ${free.y}`
			};
		})
	);
</script>

<!-- 바닥(채움)과 벽(굵은 선)을 같은 윤곽으로 그립니다. -->
<g class="room">
	<polygon class="floor" points={outline} />
	<polygon class="wall" points={outline} />
	<!-- 문·창문: 벽을 끊는 틈 선을 먼저 긋고, 문은 문짝과 열림 호, 창문은 점선 유리를 그립니다. -->
	{#each openings as { opening, geometry, arc } (opening.id)}
		<line
			class="gap"
			x1={geometry.start.x}
			y1={geometry.start.y}
			x2={geometry.end.x}
			y2={geometry.end.y}
		/>
		{#if opening.kind === 'door'}
			<line
				class="leaf"
				x1={geometry.hinge.x}
				y1={geometry.hinge.y}
				x2={geometry.leafEnd.x}
				y2={geometry.leafEnd.y}
			/>
			<path class="swing" d={arc} />
		{:else}
			<line
				class="window"
				x1={geometry.start.x}
				y1={geometry.start.y}
				x2={geometry.end.x}
				y2={geometry.end.y}
			/>
		{/if}
	{/each}
</g>

<style>
	/* 확대해도 선 굵기가 일정하도록 non-scaling-stroke를 모든 요소에 줍니다. */

	.room :global(*) {
		vector-effect: non-scaling-stroke;
	}

	.floor {
		fill: var(--paper);
	}

	.wall {
		fill: none;
		stroke: var(--ink);
		stroke-width: 3;
	}

	.gap {
		stroke: var(--paper);
		stroke-width: 5;
	}

	.leaf {
		stroke: var(--ink);
		stroke-width: 1.5;
	}

	.swing {
		fill: none;
		stroke: var(--steel);
		stroke-width: 1;
		stroke-dasharray: 2 4;
	}

	.window {
		stroke: var(--ink);
		stroke-width: 3;
		stroke-dasharray: 10 3;
	}
</style>
