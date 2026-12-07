<script lang="ts">
	// 부모가 넘기는 내용 조각의 타입
	import type { Snippet } from 'svelte';

	// 대화상자가 받는 속성입니다.
	interface Props {
		// 열려 있는지. 부모와 양방향으로 묶습니다(bind:open).
		open: boolean;
		// 대화상자 제목. 화면 낭독기가 대화상자 이름으로 읽습니다.
		title: string;
		// 본문 내용
		children: Snippet;
		// 아래쪽 버튼 줄(확인·취소 등). 없어도 됩니다.
		actions?: Snippet;
	}

	// $props.id()는 컴포넌트마다 겹치지 않는 id를 만들어 줍니다(서버·브라우저에서 같은 값).
	const id = $props.id();
	// $bindable()로 표시한 속성은 부모가 bind:open으로 묶을 수 있고, 여기서 바꾸면 부모에도 반영됩니다.
	let { open = $bindable(), title, children, actions }: Props = $props();
	// bind:this로 실제 <dialog> 요소를 받아 둘 변수입니다.
	let dialog = $state<HTMLDialogElement>();

	// open 값과 실제 <dialog>의 열림 상태를 맞춥니다. open이나 dialog가 바뀔 때마다 다시 돕니다.
	$effect(() => {
		// 아직 요소가 그려지지 않았으면 기다립니다.
		if (!dialog) return;
		// showModal()은 뒤 화면을 막고 초점을 가두는 네이티브 모달입니다(Esc로 닫기도 브라우저가 처리).
		// ?.()는 테스트 환경(jsdom)처럼 함수가 없는 곳에서 오류 없이 넘어가게 합니다.
		if (open && !dialog.open) dialog.showModal?.();
		// 닫히면 브라우저가 대화상자를 열었던 요소로 초점을 돌려줍니다.
		if (!open && dialog.open) dialog.close?.();
	});
</script>

<!-- aria-labelledby로 제목을 대화상자 이름으로 연결합니다. Esc 등으로 닫히면 open을 false로 맞춥니다. -->
<dialog bind:this={dialog} aria-labelledby={id} onclose={() => (open = false)}>
	<h2 {id}>{title}</h2>
	<!-- 닫혀 있을 때는 내용을 그리지 않아 같은 이름의 입력란이 겹치지 않게 합니다. -->
	{#if open}
		<div class="body">{@render children()}</div>
		{#if actions}<div class="actions">{@render actions()}</div>{/if}
	{/if}
</dialog>

<style>
	dialog {
		/* 화면이 좁아도 양옆에 1rem씩 여백이 남게 합니다. */
		width: min(30rem, calc(100vw - 2rem));
		padding: 1.5rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-media);

		/* 테마 색(밝은·어두운)을 따릅니다. */
		color: var(--ink);
		background: var(--paper);
	}

	/* 모달 뒤를 반투명 검정으로 덮습니다. */
	dialog::backdrop {
		background: rgb(0 0 0 / 45%);
	}

	/* 제목은 큰 제목 글꼴로 씁니다. */
	h2 {
		margin: 0 0 0.75rem;
		font-family: var(--font-display);
		font-size: 1.375rem;
		letter-spacing: -0.02em;
	}

	/* 버튼 줄: 오른쪽 정렬, 좁으면 다음 줄로 넘깁니다. */
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 0.5rem;
		margin-top: 1.25rem;
	}
</style>
