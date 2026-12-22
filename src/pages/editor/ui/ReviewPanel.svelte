<script lang="ts">
	// 오른쪽 패널의 "점검" 영역입니다. 소비 전력·콘센트 구·합계 요약과 점검 결과(오류·주의·통과) 목록을 보여 줍니다.
	import { Icon, type IconName } from '#shared/ui';
	import type { Finding } from '#entities/plan';
	import type { EditorSession } from '../model/session.svelte';

	let { session }: { session: EditorSession } = $props();

	const analysis = $derived(session.analysis);
	// 심각도별 아이콘과 글자 이름입니다. 색만으로 구분하지 않고 아이콘과 글자를 함께 둡니다.
	const SEVERITY: Record<Finding['severity'], { icon: IconName; label: string }> = {
		error: { icon: 'stop', label: '오류' },
		warning: { icon: 'alert', label: '주의' },
		ok: { icon: 'check', label: '통과' }
	};

	// 결과를 누르면 관련된 첫 물건을 선택하고 도면에서 그 물건으로 초점을 옮깁니다.
	function reveal(finding: Finding) {
		const [first] = finding.itemIds;
		if (!first) return;
		session.select(first);
		session.requestFocus(first);
	}
</script>

<section class="panel" aria-labelledby="review-heading">
	<h2 id="review-heading">점검</h2>
	<!-- 요약: 이름(dt)과 값(dd)을 짝지은 정의 목록 -->
	<dl class="totals">
		<div>
			<dt>소비 전력</dt>
			<dd>{analysis.power.totalWatts.toLocaleString('ko-KR')}W</dd>
		</div>
		<div>
			<dt>콘센트 구</dt>
			<dd>{analysis.power.portsUsed}/{analysis.power.portsTotal}</dd>
		</div>
		<div>
			<dt>전원 연결</dt>
			<dd>{analysis.power.connected}/{analysis.power.devices}대</dd>
		</div>
		<div>
			<dt>합계</dt>
			<dd>{analysis.cost.toLocaleString('ko-KR')}원</dd>
		</div>
	</dl>

	<p class="summary">오류 {analysis.errorCount}건 · 주의 {analysis.warningCount}건</p>

	<!-- 점검 결과가 없으면 안내 문구, 있으면 목록(관련 물건이 없는 결과는 버튼을 비활성화) -->
	{#if analysis.findings.length === 0}
		<p class="empty">물건을 놓으면 겹침, 동선, 시청 거리, 전력을 점검합니다.</p>
	{:else}
		<ul>
			{#each analysis.findings as finding (finding.id)}
				{const severity = $derived(SEVERITY[finding.severity])}
				<li class={finding.severity}>
					<button
						type="button"
						disabled={finding.itemIds.length === 0}
						onclick={() => reveal(finding)}
					>
						<Icon name={severity.icon} size={18} />
						<span class="text">
							<strong><span class="tag">{severity.label}</span> {finding.title}</strong>
							<span class="detail">{finding.detail}</span>
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.panel {
		display: grid;
		gap: 0.75rem;
		padding: 1rem;
	}

	h2 {
		font-family: var(--font-display);
		font-size: 1.125rem;
		letter-spacing: -0.02em;
	}

	.totals {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		margin: 0;
	}

	.totals div {
		padding-top: 0.5rem;
		border-top: 1px solid var(--line);
	}

	dt {
		font-size: 0.75rem;
		color: var(--ink-2);
	}

	dd {
		margin: 0;
		font-family: var(--font-mono);
		font-size: 0.9375rem;
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}

	.summary {
		font-size: 0.875rem;
		font-weight: 500;
	}

	.empty {
		font-size: 0.875rem;
		color: var(--ink-2);
	}

	ul {
		display: grid;
		gap: 0.25rem;
	}

	button {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.5rem;
		width: 100%;
		min-height: 2.75rem;
		padding: 0.5rem;
		border: 0;
		border-radius: var(--radius-field);
		font-size: 0.875rem;
		text-align: left;
		color: var(--ink);
		background: transparent;
		cursor: pointer;
	}

	/* 누를 수 없는 결과(관련 물건 없음)는 손 모양 커서를 쓰지 않습니다. */
	button:disabled {
		cursor: default;
	}

	button:hover:not(:disabled) {
		background: var(--paper-2);
	}

	.error :global(svg),
	.warning :global(svg) {
		color: var(--accent-deep);
	}

	.ok :global(svg) {
		color: var(--ok);
	}

	.text {
		display: grid;
		gap: 0.125rem;
	}

	strong {
		font-weight: 500;
	}

	.tag {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-weight: 500;
	}

	.error .tag,
	.warning .tag {
		color: var(--accent-deep);
	}

	.ok .tag {
		color: var(--ok);
	}

	.detail {
		color: var(--ink-2);
	}
</style>
