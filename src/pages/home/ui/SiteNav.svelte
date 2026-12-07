<script lang="ts">
	// 첫 화면 위쪽에 고정된 메뉴입니다. 로고, 스크롤 진행 표시(현재 구간), 구간 링크, X-ray·테마 전환을 둡니다.
	import { BrandMark } from '#shared/ui';
	import { resolve } from '$app/paths';
	import { ThemeToggle } from '#features/toggle-theme';
	import { XrayToggle } from '#features/toggle-xray';
	import type { ScrollTracker } from '../model/scroll.svelte';

	let { tracker }: { tracker: ScrollTracker } = $props();

	// 메뉴 링크: [구간 id, 글자]. 같은 페이지 안의 구간으로 이동합니다.
	const LINKS = [
		['build', '과정'],
		['checks', '점검'],
		['plans', '내 배치도']
	] as const;
</script>

<header class="nav">
	<div class="pill brand">
		<a class="mark" href={resolve('/')} aria-label="V 처음으로"><BrandMark /></a>
	</div>
	<!-- 진행 표시는 장식이라 스크린리더에서는 숨깁니다(aria-hidden). 진행률은 막대 길이(scaleX)로 보여 줍니다. -->
	<div class="readout" aria-hidden="true">
		<span class="progress"><span style:transform={`scaleX(${tracker.progress})`}></span></span>
		<span class="measure">{tracker.section}</span>
	</div>
	<!-- 주 메뉴: 구간 링크는 해시(#id) 링크라 앱 경로 변환(resolve) 없이 씁니다. -->
	<nav class="pill" aria-label="주 메뉴">
		{#each LINKS as [id, label] (id)}
			<a class="item" href={`#${id}`}>{label}</a>
		{/each}
		<XrayToggle />
		<ThemeToggle />
	</nav>
</header>

<style>
	.nav {
		position: fixed;
		top: 40px;
		right: 0;
		left: 0;
		z-index: 100;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-inline: calc(var(--shell) + 1rem) var(--shell);
		pointer-events: none;
	}

	.pill {
		display: flex;
		align-items: center;
		gap: 0.125rem;
		padding: 0.25rem;
		border: 1px solid var(--line);
		border-radius: 0;
		background: var(--paper);
		pointer-events: auto;
	}

	/* 로고는 회색 테두리 없이 둡니다(인트로의 로고와 이어지게). 두께는 남겨 자리가 그대로이고, 바탕은 남겨 스크롤한 내용 위에서도 잘 보입니다. */
	.brand {
		border-color: transparent;
	}

	.mark {
		display: inline-flex;
		align-items: flex-end;
		gap: 0.1875rem;
		min-height: 2.75rem;
		padding: 0.5rem 0.875rem;
		font-family: var(--font-display);
		font-size: 1.375rem;
		font-weight: 500;
		line-height: 1.2;
		color: inherit;
		text-decoration: none;
	}

	.item {
		display: flex;
		align-items: center;
		height: 2.75rem;
		padding: 0 0.8rem;
		border-radius: 0;
		font-size: 0.875rem;
		font-weight: 500;
		white-space: nowrap;
		color: inherit;
		text-decoration: none;
		transition: background-color 0.3s var(--ease);
	}

	/* HUD 메뉴: 올리면 흑백이 뒤집힙니다. */
	.item:hover {
		color: var(--paper);
		background: var(--ink);
	}

	.readout {
		position: absolute;
		left: 50%;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		transform: translateX(-50%);
	}

	.progress {
		position: relative;
		display: block;
		width: 72px;
		height: 2px;
		overflow: hidden;
		background: var(--tick);
	}

	.progress > span {
		position: absolute;
		inset: 0;
		background: var(--accent);
		transform-origin: 0;
	}

	.readout .measure {
		color: var(--ink);
	}

	/* 폭이 줄면 진행 표시를 숨기고, 더 좁으면(767px 이하) 구간 링크도 숨겨 로고와 전환 버튼만 남깁니다. */
	@media (width <= 1023px) {
		.readout {
			display: none;
		}
	}

	@media (width <= 767px) {
		.nav {
			top: 0.75rem;
			padding-inline: var(--shell);
		}

		.item {
			display: none;
		}
	}
</style>
