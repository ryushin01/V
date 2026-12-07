<script lang="ts">
	// 첫 화면 히어로 영역에 깔리는 가로·세로 눈금자(장식)입니다. 마우스 위치에 맞춰 눈금자에 표시가 따라갑니다.
	import type { Attachment } from 'svelte/attachments';
	import { on } from 'svelte/events';
	import { Ruler } from '#shared/ui';

	/** 큰 눈금 64px, 잔눈금 8px 고정입니다. */
	const STEP = { majorCm: 64, minorCm: 8 };

	// 영역 크기(px)와 마우스 위치(영역 기준). 마우스가 영역을 벗어나면 null.
	let width = $state(0);
	let height = $state(0);
	let pointer = $state<{ x: number; y: number } | null>(null);

	// 부모 요소의 포인터 움직임을 읽어 위치를 갱신하는 attachment입니다. 요소가 사라지면 정리 함수가 이벤트를 해제합니다.
	const track: Attachment<HTMLElement> = (node) => {
		const parent = node.parentElement;
		if (!parent) return;
		const offs = [
			on(parent, 'pointermove', (event) => {
				const rect = parent.getBoundingClientRect();
				pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
			}),
			on(parent, 'pointerleave', () => (pointer = null))
		];
		return () => {
			for (const off of offs) off();
		};
	};
</script>

<!-- 장식이라 스크린리더에서는 숨깁니다. 눈금자 크기는 영역 크기에 맞춥니다. -->
<div
	class="rulers"
	bind:clientWidth={width}
	bind:clientHeight={height}
	{@attach track}
	aria-hidden="true"
>
	<div class="x">
		<Ruler
			axis="x"
			bare
			fixedStep={STEP}
			length={width}
			scale={1}
			offset={0}
			pointer={pointer?.x ?? null}
		/>
	</div>
	<div class="y">
		<Ruler
			axis="y"
			bare
			fixedStep={STEP}
			length={height}
			scale={1}
			offset={0}
			pointer={pointer?.y ?? null}
		/>
	</div>
</div>

<style>
	.rulers {
		--ruler-x: 32px;
		--ruler-y: 32px;

		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.x {
		position: absolute;
		top: 0;
		right: 0;
		left: 0;
	}

	.y {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		display: grid;
	}

	@media (width <= 767px) {
		.rulers {
			display: none;
		}
	}
</style>
