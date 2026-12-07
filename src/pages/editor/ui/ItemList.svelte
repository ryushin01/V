<script lang="ts">
	// 오른쪽 패널의 "놓은 물건" 목록입니다. 도면에서 고르기 어려운 물건도 목록으로 선택할 수 있습니다.
	import type { EditorSession } from '../model/session.svelte';

	let { session }: { session: EditorSession } = $props();
</script>

<!-- 제목(h2)과 연결된 영역으로 스크린리더가 "놓은 물건" 영역으로 읽습니다. -->
<section class="panel" aria-labelledby="items-heading">
	<h2 id="items-heading">놓은 물건 <span class="measure">{session.items.length}</span></h2>
	{#if session.items.length === 0}
		<p class="empty">왼쪽 목록에서 물건을 추가해 주세요.</p>
	{:else}
		<ul>
			{#each session.items as item (item.id)}
				<li>
					<!-- 선택된 물건은 aria-pressed로 알리고, 누르면 선택과 함께 도면의 그 물건으로 초점을 옮깁니다. -->
					<button
						type="button"
						aria-pressed={session.selectedId === item.id}
						onclick={() => {
							session.select(item.id);
							session.requestFocus(item.id);
						}}
					>
						<span>{item.name}</span>
						<span class="measure">{Math.round(item.x)}, {Math.round(item.y)}</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.panel {
		padding: 1rem;
		border-bottom: 1px solid var(--line);
	}

	h2 {
		margin-bottom: 0.5rem;
		font-family: var(--font-display);
		font-size: 1.125rem;
		letter-spacing: -0.02em;
	}

	.empty {
		font-size: 0.875rem;
		color: var(--ink-2);
	}

	button {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		align-items: center;
		width: 100%;
		min-height: 2.25rem;
		padding: 0 0.5rem;
		border: 0;
		border-radius: var(--radius-field);
		font-size: 0.875rem;
		text-align: left;
		color: var(--ink);
		background: transparent;
		cursor: pointer;
	}

	button:hover {
		background: var(--paper-2);
	}

	/* 선택된 항목은 색만이 아니라 왼쪽 막대로도 구분합니다. */
	button[aria-pressed='true'] {
		box-shadow: inset 2px 0 0 var(--accent-deep);
		background: var(--paper-2);
	}
</style>
