<script lang="ts">
	// Snippet: 부모가 넘겨주는 "그릴 내용 조각"의 타입입니다(Svelte 5에서 slot을 대신함).
	import type { Snippet } from 'svelte';
	// <button>이 받을 수 있는 모든 HTML 속성(disabled, onclick, aria-* 등)의 타입입니다.
	import type { HTMLButtonAttributes } from 'svelte/elements';
	// resolve()가 돌려주는 "앱 안에서 검증된 주소"의 타입입니다.
	import type { ResolvedPathname } from '$app/types';
	// 오른쪽 원형 화살표에 쓰는 아이콘
	import Icon from './Icon.svelte';

	// 이 컴포넌트가 받는 속성(props)의 모양입니다. 버튼 속성 전체에 몇 가지를 더합니다.
	interface Props extends HTMLButtonAttributes {
		// 색 조합: primary(검정 채움), ghost(테두리만), danger(삭제처럼 위험한 동작)
		variant?: 'primary' | 'ghost' | 'danger';
		// 크기: md(기본), sm(도구 막대용 작은 버튼)
		size?: 'md' | 'sm';
		// 넣으면 같은 모양의 링크(<a>)로 그립니다. resolve()로 만든 앱 안 주소만 받습니다.
		href?: ResolvedPathname;
		// true면 글자 옆에 원형 화살표를 붙입니다.
		arrow?: boolean;
		// 버튼 안에 그릴 내용(글자·아이콘)
		children: Snippet;
	}

	// $props()로 속성을 받습니다. "= 값"은 넘기지 않았을 때의 기본값입니다.
	let {
		variant = 'ghost',
		size = 'md',
		href,
		arrow = false,
		children,
		// <button>의 기본 type은 submit이라 폼 안에서 실수로 제출되므로 button을 기본으로 둡니다.
		type = 'button',
		// class는 JS 예약어라 className이라는 이름으로 받습니다.
		class: className,
		// 나머지 속성(onclick, disabled, aria-label …)은 rest에 모아 <button>에 그대로 넘깁니다.
		...rest
	}: Props = $props();
</script>

<!-- 버튼과 링크가 같은 내용을 그리도록 내용을 snippet 하나로 정의합니다. -->
{#snippet content()}
	<!-- 부모가 넘긴 글자·아이콘 -->
	{@render children()}
	{#if arrow}
		<!-- 화살표는 꾸밈이라 화면 낭독기가 읽지 않게 aria-hidden을 붙입니다. -->
		<span class="arrow" aria-hidden="true"><Icon name="arrow" size={16} /></span>
	{/if}
{/snippet}

<!-- href가 있으면 링크, 없으면 버튼으로 그립니다(이동은 링크, 동작은 버튼이 접근성 원칙). -->
{#if href}
	<!-- href 타입이 ResolvedPathname이라 resolve()를 거친 주소만 들어옵니다. 규칙은 타입을 모르므로 이 줄만 알립니다. -->
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
	<a {href} class={['btn', variant, size, className, arrow && 'has-arrow']}>{@render content()}</a>
{:else}
	<!-- class에 배열을 주면 Svelte가 거짓 값(false, undefined)을 빼고 공백으로 이어 줍니다. -->
	<button {type} class={['btn', variant, size, className, arrow && 'has-arrow']} {...rest}
		>{@render content()}</button
	>
{/if}

<style>
	/* 모든 버튼의 공통 모양입니다. */
	.btn {
		/* 글자와 아이콘을 가로로 가운데 정렬합니다. */
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;

		/* 누르기 쉬운 높이(52px)를 보장합니다(접근성 권장 44px 이상). */
		min-height: 3.25rem;
		padding: 0 1.5rem;

		/* 테두리 자리를 미리 잡아 두어 변형끼리 크기가 같게 합니다. */
		border: 1px solid transparent;
		border-radius: 0;

		/* 브라우저 기본 버튼 글꼴 대신 페이지 글꼴을 씁니다. */
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 500;

		/* 버튼 글자는 줄바꿈하지 않습니다. */
		white-space: nowrap;

		/* 링크로 그릴 때 밑줄을 없앱니다. */
		text-decoration: none;
		color: inherit;
		background: transparent;
		cursor: pointer;

		/* 색이 바뀔 때 부드럽게 넘어가게 합니다(--ease는 전역 CSS의 가속 곡선). */
		transition:
			background-color 0.2s var(--ease),
			color 0.2s var(--ease),
			border-color 0.2s var(--ease);
	}

	/* 화살표가 붙으면 오른쪽 여백을 줄여 화살표 상자가 가장자리에 붙게 합니다. */
	.has-arrow {
		gap: 0.875rem;
		padding: 0 0.5rem 0 1.5rem;
	}

	/* 빨간 정사각형 안의 흰 화살표입니다. */
	.arrow {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 0;
		color: #fff;
		background: #d92c2c;
		transition: transform 0.25s var(--ease);
	}

	/* 마우스를 올리면 화살표가 45도 돌아갑니다. */
	.btn:hover .arrow {
		transform: rotate(45deg);
	}

	/* 작은 버튼(도구 막대·도면 조작) */
	.sm {
		min-height: 2.25rem;
		padding: 0 0.75rem;
		font-size: 0.8125rem;
	}

	/* 주 동작: 글자색과 배경색을 뒤집고 붉은 그림자를 아래에 깝니다. */
	.primary {
		color: var(--paper);
		background: var(--ink);
		box-shadow: 0 18px 40px -18px var(--accent);
	}

	/* 보조 동작: 테두리만 있는 버튼 */
	.ghost {
		border-color: var(--control);
		background: var(--paper);
	}

	/* 보조 버튼에 마우스를 올리면 배경을 살짝 어둡게 합니다. */
	.ghost:hover {
		background: var(--paper-2);
	}

	/* 위험한 동작(삭제): 진한 빨강 테두리와 글자 */
	.danger {
		border-color: var(--accent-deep);
		color: var(--accent-deep);
		background: var(--paper);
	}

	/* 위험 버튼에 마우스를 올리면 빨강으로 채웁니다. */
	.danger:hover {
		color: var(--paper);
		background: var(--accent-deep);
	}

	/* 누를 수 없는 버튼은 흐리게 하고 커서로도 알려 줍니다. */
	.btn:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
</style>
