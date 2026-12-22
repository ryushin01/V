<script lang="ts">
	// 첫 화면 오른쪽의 세로 눈금자(스크롤바 대용)입니다. 현재 스크롤 위치를 보여 주고, 끌거나 눌러서 스크롤할 수 있습니다.
	import { onMount } from 'svelte';
	import type { ScrollTracker } from '../model/scroll.svelte';

	let { tracker }: { tracker: ScrollTracker } = $props();

	// root: 눈금자 요소. height: 눈금자 높이(px). dragging: 끌고 있는지.
	let root = $state<HTMLDivElement>();
	let height = $state(0);
	let dragging = $state(false);

	// 손잡이 높이(px). 손잡이 위치와 구간 이름 글자 위치를 진행률에서 계산합니다.
	const THUMB = 8;
	const thumbY = $derived(Math.round(tracker.progress * Math.max(0, height - THUMB)));
	const labelY = $derived(Math.min(Math.max(thumbY - 8, 0), Math.max(0, height - 24)));

	// 눈금자가 있는 동안 문서에 has-scale 표시를 달아, 기본 스크롤바를 숨기는 스타일이 적용되게 합니다.
	onMount(() => {
		document.documentElement.classList.add('has-scale');
		return () => document.documentElement.classList.remove('has-scale');
	});

	// 포인터가 눈금자의 어느 비율(0~1) 위치인지 구합니다.
	function ratio(event: PointerEvent) {
		const rect = root?.getBoundingClientRect();
		return rect && rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0;
	}

	// 누르면 그 위치로 스크롤하고 끌기를 시작합니다(포인터를 잡아 눈금자 밖으로 나가도 계속 받음).
	function handleDown(event: PointerEvent) {
		event.preventDefault();
		dragging = true;
		root?.setPointerCapture?.(event.pointerId);
		tracker.scrollToProgress(ratio(event), false);
	}

	// 끄는 동안에는 즉시(부드러운 이동 없이) 따라가게 합니다.
	function handleMove(event: PointerEvent) {
		if (dragging) tracker.scrollToProgress(ratio(event), true);
	}

	function endDrag() {
		dragging = false;
	}
</script>

<!-- 스크롤바를 대신하는 시각 표현입니다. 휠, 터치, 키보드 스크롤은 그대로 동작합니다. -->
<div
	bind:this={root}
	bind:clientHeight={height}
	class={['scale', { 'is-dragging': dragging }]}
	aria-hidden="true"
	title="끌거나 눌러서 스크롤"
	data-testid="page-scale"
	onpointerdown={handleDown}
	onpointermove={handleMove}
	onpointerup={endDrag}
	onpointercancel={endDrag}
>
	<span class="label" style:transform={`translate3d(0, ${labelY}px, 0)`}>{tracker.section}</span>
	<div class="thumb" style:transform={`translate3d(0, ${thumbY}px, 0)`}></div>
</div>

<style>
	.scale {
		position: fixed;
		top: calc(var(--nav-h) + 8px);
		right: 6px;
		bottom: 16px;
		z-index: 90;
		width: 22px;
		background:
			repeating-linear-gradient(to bottom, var(--tick) 0 1px, transparent 1px 8px) right top / 5px
				100% no-repeat,
			repeating-linear-gradient(to bottom, var(--tick) 0 1px, transparent 1px 64px) right top / 12px
				100% no-repeat;
		cursor: grab;
		touch-action: none;
	}

	.scale.is-dragging {
		cursor: grabbing;
	}

	.thumb {
		position: absolute;
		top: 0;
		right: 4px;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--accent);
		box-shadow: 0 0 0 3px var(--paper);
		will-change: transform;
	}

	.label {
		position: absolute;
		top: 0;
		right: 20px;
		padding: 5px 8px;
		border: 1px solid var(--line);
		border-radius: 4px;
		font-family: var(--font-mono);
		font-size: 11px;
		line-height: 1;
		white-space: nowrap;
		color: var(--ink);
		background: var(--paper);
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.25s var(--ease);
	}

	.scale:hover .label,
	.scale.is-dragging .label {
		opacity: 1;
	}

	@media (width <= 767px), (hover: none) {
		.scale {
			display: none;
		}
	}
</style>
