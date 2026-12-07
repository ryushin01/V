<script lang="ts">
	// 부모가 넘기는 <option> 목록의 타입
	import type { Snippet } from 'svelte';
	// <select>가 받을 수 있는 HTML 속성의 타입
	import type { HTMLSelectAttributes } from 'svelte/elements';
	// 오른쪽 아래 화살표 아이콘
	import Icon from './Icon.svelte';

	// value와 children은 따로 정의하므로 기본 속성에서 뺍니다(Omit).
	interface Props extends Omit<HTMLSelectAttributes, 'value' | 'children'> {
		// 위에 보이는 이름
		label: string;
		// 고른 값. bind:value로 양방향 연결할 수 있습니다.
		value?: string;
		// 선택 칸 id
		id?: string;
		// <option> 목록
		children: Snippet;
	}

	// 컴포넌트마다 겹치지 않는 기본 id
	const uid = $props.id();
	// 나머지 속성(onchange, disabled …)은 rest로 <select>에 넘깁니다.
	let { label, value = $bindable(), id = uid, children, ...rest }: Props = $props();
</script>

<div class="field">
	<!-- 레이블과 선택 칸을 for·id로 연결합니다. -->
	<label for={id}>{label}</label>
	<div class="control">
		<!-- 네이티브 <select>라 키보드·화면 낭독기 지원을 브라우저가 해 줍니다. -->
		<select {id} bind:value {...rest}>
			{@render children()}
		</select>
		<!-- 브라우저 기본 화살표는 위치를 맞출 수 없어 직접 그립니다. 꾸밈이라 보조기술과 포인터에서 뺍니다. -->
		<span class="arrow" aria-hidden="true"><Icon name="down" size={16} /></span>
	</div>
</div>

<style>
	.field {
		/* 화살표 오른쪽 간격을 왼쪽(테두리 + 안쪽 여백)과 같게 맞추는 기준값입니다. */
		--select-border: 1px;
		--select-pad: 0.625rem;
		--select-icon: 1rem;

		/* 레이블과 선택 칸을 세로로 쌓습니다. */
		display: grid;
		align-content: start;
		gap: 0.25rem;
		min-width: 0;
	}

	/* 레이블: 작은 보조색 글자 */
	label {
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	/* 화살표를 겹쳐 놓을 기준 상자 */
	.control {
		position: relative;
	}

	select {
		/* 브라우저 기본 모양(화살표 포함)을 지웁니다. */
		appearance: none;
		width: 100%;
		min-height: 2.5rem;

		/* 오른쪽은 화살표 자리를 비워 둡니다. */
		padding: 0 calc(var(--select-pad) + var(--select-icon) + 0.375rem) 0 var(--select-pad);
		border: var(--select-border) solid var(--control);
		border-radius: var(--radius-field);
		font-size: 0.875rem;
		color: var(--ink);
		background: var(--paper);
		cursor: pointer;
	}

	/* 직접 그린 화살표를 오른쪽 가운데에 둡니다. */
	.arrow {
		position: absolute;
		top: 50%;
		right: calc(var(--select-border) + var(--select-pad));
		display: flex;
		width: var(--select-icon);
		height: var(--select-icon);
		color: var(--ink-2);
		transform: translateY(-50%);

		/* 화살표를 눌러도 선택 칸이 열리도록 포인터를 통과시킵니다. */
		pointer-events: none;
	}
</style>
