<script lang="ts">
	// 왼쪽 "물건 추가" 패널입니다. 카탈로그를 분류별로 접어 보여 주고, 검색·최근 추가 목록·내 제품(직접 등록, 파일 내보내기·가져오기)을 다룹니다.
	import { onMount } from 'svelte';
	import { downloadText, readTextFile } from '#shared/lib/file';
	import { Button, Icon, LiveMessage } from '#shared/ui';
	import {
		LISTED_CATALOG,
		CATEGORY_KEYS,
		CATEGORY_LABELS,
		CustomProductLimitError,
		matchesCatalogQuery,
		listCustomProducts,
		onPlanChange,
		parseCustomProductsFile,
		saveCustomProducts,
		stringifyCustomProducts,
		PLAN_FILE_MAX_BYTES,
		PLAN_LIMITS,
		type CatalogEntry
	} from '#entities/plan';
	import type { EditorSession } from '../model/session.svelte';
	import CustomProductDialog from './CustomProductDialog.svelte';

	let { session }: { session: EditorSession } = $props();

	// query: 검색어. mine: 내 제품 목록. dialogOpen·editing: 등록/수정 대화상자 상태. fileError·fileNote: 파일 작업 결과 안내.
	let query = $state('');
	let mine = $state.raw<CatalogEntry[]>([]);
	let dialogOpen = $state(false);
	let editing = $state.raw<CatalogEntry | null>(null);
	let fileInput = $state<HTMLInputElement>();
	let fileError = $state('');
	let fileNote = $state('');
	// 가져오기가 진행 중인지(중복 실행을 막음).
	let importing = false;

	// 최근에 놓은 물건은 이 브라우저에만 기억하는 편의 기능입니다. 저장소를 못 쓰면 없이 동작합니다.
	const RECENT_KEY = 'v-recent-items';
	const RECENT_LIMIT = 6;
	let recentIds = $state<string[]>([]);
	let opened = $state<Record<string, boolean>>({});

	// 저장된 최근 목록을 읽습니다. 형식이 틀리거나 저장소를 못 쓰면 빈 목록입니다.
	function readRecent(): string[] {
		try {
			const value: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
			if (!Array.isArray(value)) return [];
			// 목록의 키가 겹치지 않도록 같은 id는 한 번만 씁니다.
			const ids = value.filter((id): id is string => typeof id === 'string');
			return [...new Set(ids)].slice(0, RECENT_LIMIT);
		} catch {
			return [];
		}
	}

	// 물건을 놓고 최근 목록의 맨 앞에 올립니다(같은 id는 중복 제거, 최대 6개).
	function add(id: string) {
		// 한도에 걸려 놓지 못한 물건은 최근 목록에 넣지 않습니다.
		if (!session.canAddItem) return;
		session.addItem(id);
		recentIds = [id, ...recentIds.filter((other) => other !== id)].slice(0, RECENT_LIMIT);
		try {
			localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds));
		} catch {
			// 비공개 창 등에서는 기억하지 않습니다.
		}
	}

	// 저장소에서 내 제품 목록을 다시 읽습니다(실패하면 빈 목록).
	async function refresh() {
		try {
			mine = await listCustomProducts();
		} catch {
			mine = [];
		}
	}

	// 화면이 뜨면 최근 목록과 내 제품을 읽고, 다른 탭의 내 제품 변경 알림을 구독합니다(정리 함수가 구독을 해제).
	onMount(() => {
		recentIds = readRecent();
		void refresh();
		// 다른 탭에서 내 제품을 등록·고치기·삭제하면 목록과 놓은 물건의 정의를 다시 읽습니다.
		return onPlanChange((change) => {
			if (change.type === 'products') void refresh();
		});
	});

	function openDialog(entry: CatalogEntry | null) {
		editing = entry;
		dialogOpen = true;
	}

	// 등록·수정 대화상자에서 저장했을 때: 새로 놓겠다고 했으면 바로 배치도에 추가합니다.
	async function handleSaved(entry: CatalogEntry, place: boolean) {
		await refresh();
		if (place) add(entry.id);
		else session.announcement = `${entry.name} 정보를 저장했습니다.`;
	}

	async function handleDeleted() {
		await refresh();
		session.announcement = '내 제품에서 삭제했습니다.';
	}

	function exportMine() {
		fileError = '';
		downloadText('v-custom-products.json', stringifyCustomProducts(mine));
		fileNote = `내 제품 ${mine.length}개를 파일로 내보냈습니다.`;
		session.announcement = fileNote;
	}

	async function importMine(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		input.value = '';
		if (!file || importing) return;
		importing = true;
		fileError = '';
		fileNote = '';
		try {
			// 크기를 먼저 확인한 뒤 글자로 읽고, 형식을 검사합니다. 문제가 있으면 오류만 보이고 저장하지 않습니다.
			const read = await readTextFile(file, PLAN_FILE_MAX_BYTES);
			if (!read.ok) {
				fileError = read.error;
				return;
			}
			const parsed = parseCustomProductsFile(read.text);
			if (!parsed.ok) {
				fileError = parsed.error;
				return;
			}
			// 이미 있는 id는 "바뀐 제품", 없으면 "새 제품"으로 세어 결과 안내문에 씁니다.
			const known = new Set(mine.map((entry) => entry.id));
			const updated = parsed.entries.filter((entry) => known.has(entry.id)).length;
			await saveCustomProducts(parsed.entries);
			await refresh();
			const parts = [`새 제품 ${parsed.entries.length - updated}개`];
			if (updated > 0) parts.push(`바뀐 제품 ${updated}개`);
			if (parsed.skipped > 0) parts.push(`읽을 수 없어 건너뛴 항목 ${parsed.skipped}개`);
			fileNote = `내 제품을 가져왔습니다. ${parts.join(', ')}.`;
			session.announcement = fileNote;
		} catch (error) {
			fileError =
				error instanceof CustomProductLimitError
					? `${error.message} 가져오면 ${error.total}개가 되어 가져오지 않았습니다.`
					: '저장하지 못했습니다. 비공개 창이라면 일반 창에서 열어 주세요.';
		} finally {
			importing = false;
		}
	}

	// 검색 중인지(검색 중에는 최근 목록을 숨기고 분류를 모두 펼침).
	const searching = $derived(query.trim() !== '');
	// 최근 목록의 id를 제품으로 바꿉니다(지워진 제품은 건너뜀).
	const recent = $derived(
		recentIds
			.map(
				(id) =>
					LISTED_CATALOG.find((entry) => entry.id === id) ?? mine.find((entry) => entry.id === id)
			)
			.filter((entry): entry is CatalogEntry => entry !== undefined)
	);

	const mineFiltered = $derived(mine.filter((entry) => matchesCatalogQuery(entry, query)));

	// 분류별로 검색어에 맞는 제품만 모읍니다.
	const groups = $derived(
		CATEGORY_KEYS.map((category) => ({
			category,
			label: CATEGORY_LABELS[category],
			entries: LISTED_CATALOG.filter(
				(entry) => entry.category === category && matchesCatalogQuery(entry, query)
			)
		})).filter((group) => group.entries.length > 0)
	);
	const count = $derived(
		groups.reduce((sum, group) => sum + group.entries.length, 0) + mineFiltered.length
	);
</script>

<!-- 제품 한 줄: 브랜드·이름·크기(가로×세로)를 보이고, 누르면 배치도에 추가합니다. 추정 치수는 "추정"으로 표시합니다. -->
{#snippet row(entry: CatalogEntry)}
	<li>
		<button type="button" disabled={!session.canAddItem} onclick={() => add(entry.id)}>
			<span class="name">
				{#if entry.brand}<span class="brand">{entry.brand}</span>{/if}
				{entry.name}
			</span>
			<span class="measure"
				>{entry.width}×{entry.depth}{#if entry.dimsBasis === 'estimate'}<span class="estimate">
						추정</span
					>{/if}</span
			>
			<Icon name="plus" size={16} />
			<span class="sr-only">배치도에 추가</span>
		</button>
	</li>
{/snippet}

<section class="panel" aria-labelledby="catalog-heading">
	<h2 id="catalog-heading" tabindex="-1">물건 추가</h2>
	{#if !session.canAddItem}
		<p class="limit">물건은 {PLAN_LIMITS.items}개까지 놓을 수 있습니다.</p>
	{/if}
	<!-- 검색 입력란: 결과 개수는 role=status로 알려 스크린리더 사용자도 결과 수를 압니다. -->
	<div class="search">
		<label for="catalog-search">모델명이나 제조사로 찾기</label>
		<input
			id="catalog-search"
			type="search"
			autocomplete="off"
			placeholder="예: G9, PS5, LG"
			bind:value={query}
			aria-describedby="catalog-count"
		/>
		<p id="catalog-count" class="measure" role="status">{count}개</p>
	</div>
	<!-- 내 제품 영역: 등록·고치기·파일 내보내기/가져오기 -->
	<details open class="mine">
		<summary>내 제품 <span class="measure">{mine.length}</span></summary>
		<p class="hint">
			카탈로그에 없는 제품은 직접 등록해 치수와 전력을 마음대로 정할 수 있습니다. 파일로 내보내 다른
			기기에서 가져올 수 있고, 배치도 파일에 담긴 제품도 가져올 수 있습니다.
		</p>
		{#if mineFiltered.length > 0}
			<ul>
				{#each mineFiltered as entry (entry.id)}
					<li class="mine-row">
						<button type="button" disabled={!session.canAddItem} onclick={() => add(entry.id)}>
							<span class="name">
								{#if entry.brand}<span class="brand">{entry.brand}</span>{/if}
								{entry.name}
							</span>
							<span class="measure">{entry.width}×{entry.depth}</span>
							<Icon name="plus" size={16} />
							<span class="sr-only">배치도에 추가</span>
						</button>
						<Button size="sm" aria-label={`${entry.name} 고치기`} onclick={() => openDialog(entry)}>
							고치기
						</Button>
					</li>
				{/each}
			</ul>
		{/if}
		<div class="register">
			<Button size="sm" onclick={() => openDialog(null)}
				><Icon name="plus" size={16} /> 제품 등록</Button
			>
			{#if mine.length > 0}
				<Button size="sm" onclick={exportMine}
					><Icon name="download" size={16} /> 파일로 내보내기</Button
				>
			{/if}
			<input
				bind:this={fileInput}
				type="file"
				accept="application/json,.json"
				hidden
				onchange={importMine}
			/>
			<Button size="sm" onclick={() => fileInput?.click()}
				><Icon name="upload" size={16} /> 파일에서 가져오기</Button
			>
		</div>
		<LiveMessage message={fileError} size="0.8125rem" gap="0.75rem" />
		{#if fileNote}<p class="hint">{fileNote}</p>{/if}
	</details>
	{#if count === 0}
		<p class="empty">
			찾는 물건이 없습니다. 비슷한 크기의 기본 물건을 놓고 규격을 직접 입력해 주세요.
		</p>
	{/if}
	<!-- 최근 추가한 물건(검색 중이 아닐 때만) -->
	{#if !searching && recent.length > 0}
		<details open class="recent">
			<summary>최근 추가한 물건 <span class="measure">{recent.length}</span></summary>
			<ul>
				{#each recent as entry (entry.id)}
					{@render row(entry)}
				{/each}
			</ul>
		</details>
	{/if}
	{#each groups as group (group.category)}
		<!-- 목록이 길어 분류는 접어 두고, 검색하면 결과가 있는 분류를 모두 펼칩니다. -->
		<details
			bind:open={
				() => searching || (opened[group.category] ?? false),
				(value) => {
					if (!searching) opened[group.category] = value;
				}
			}
		>
			<summary>{group.label} <span class="measure">{group.entries.length}</span></summary>
			<ul>
				{#each group.entries as entry (entry.id)}
					{@render row(entry)}
				{/each}
			</ul>
		</details>
	{/each}
</section>

<CustomProductDialog
	bind:open={dialogOpen}
	{editing}
	onsaved={handleSaved}
	ondeleted={handleDeleted}
/>

<style>
	.panel {
		padding: 1rem;
	}

	h2 {
		margin-bottom: 0.5rem;
		font-family: var(--font-display);
		font-size: 1.125rem;
		letter-spacing: -0.02em;
		outline: none;
	}

	.limit,
	.empty {
		margin-bottom: 0.5rem;
		font-size: 0.875rem;
	}

	.limit {
		color: var(--accent-deep);
	}

	.empty {
		color: var(--ink-2);
	}

	.search {
		display: grid;
		gap: 0.25rem;
		margin-bottom: 0.75rem;
	}

	.search label {
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	.search input {
		min-height: 2.5rem;
		padding: 0 0.625rem;
		border: 1px solid var(--control);
		border-radius: var(--radius-field);
		font-size: 0.875rem;
		color: var(--ink);
		background: var(--paper);
	}

	.hint {
		margin-bottom: 0.5rem;
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	.mine-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.25rem;
	}

	.register {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		padding-bottom: 0.75rem;
	}

	details {
		border-top: 1px solid var(--line);
	}

	summary {
		padding: 0.625rem 0;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--ink-2);
		cursor: pointer;
	}

	ul {
		padding-bottom: 0.5rem;
	}

	button {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 2.5rem;
		padding: 0.375rem 0.5rem;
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

	button:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.name {
		display: grid;
		line-height: 1.3;
	}

	.estimate {
		margin-left: 0.25rem;
		color: var(--accent-deep);
	}

	.brand {
		font-family: var(--font-mono);
		font-size: 0.6875rem;
		color: var(--ink-2);
	}
</style>
