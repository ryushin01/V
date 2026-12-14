<script lang="ts">
	// 편집 화면 전체입니다. 배치도를 불러와 EditorSession을 만들고, 자동 저장·다른 탭과의 동기화·되돌리기 단축키를 맡으며
	// 물건 목록 / 도면 / 속성·점검 세 영역을 배치합니다.
	//
	// getAbortSignal: 화면이 다시 그려지거나 사라질 때 취소 신호를 얻습니다. untrack: 값을 읽어도 효과가 다시 돌지 않게 합니다.
	import { getAbortSignal, onDestroy, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { Button, PageMeta } from '#shared/ui';
	import {
		getPlan,
		listCustomProducts,
		onPlanChange,
		savePlan,
		type PlanData
	} from '#entities/plan';
	// 자동 저장이 "내용이 바뀌었는지" 알아내는 지문 함수와 편집 세션 클래스입니다.
	import { createPlanFingerprint } from '../model/autosave';
	import { EditorSession } from '../model/session.svelte';
	import CatalogPanel from './CatalogPanel.svelte';
	import EditorToolbar from './EditorToolbar.svelte';
	import FloorPlan from './FloorPlan.svelte';
	import ItemForm from './ItemForm.svelte';
	import ItemList from './ItemList.svelte';
	import ReviewPanel from './ReviewPanel.svelte';
	import RoomForm from './RoomForm.svelte';
	import UnderlayForm from './UnderlayForm.svelte';

	// id: 주소에서 받은 배치도 id.
	let { id }: { id: string } = $props();

	// 편집 세션(불러오기 전에는 null). 통째로 바꿔 끼우므로 $state.raw를 씁니다.
	let session = $state.raw<EditorSession | null>(null);
	// 불러오기 상태: 불러오는 중 / 준비됨 / 없음 / 다른 탭에서 삭제됨 / 실패.
	let loadState = $state<'loading' | 'ready' | 'missing' | 'deleted' | 'failed'>('loading');
	// 저장 상태: 저장됨 / 저장 중 / 오류(툴바에 보여 줌).
	let saveStatus = $state<'saved' | 'saving' | 'error'>('saved');
	/** 이 탭이 마지막으로 불러오거나 저장한 내용의 저장 시각. 다른 탭이 더 늦게 저장했는지 비교합니다. */
	let knownUpdatedAt = 0;

	$effect(() => {
		// id가 바뀌거나 화면을 떠나면 signal이 취소되어, 늦게 도착한 이전 배치도가 화면을 덮지 않습니다.
		const signal = getAbortSignal();
		loadState = 'loading';
		getPlan(id)
			.then((plan) => {
				if (signal.aborted) return;
				session = plan ? new EditorSession(plan) : null;
				knownUpdatedAt = plan?.updatedAt ?? 0;
				loadState = plan ? 'ready' : 'missing';
			})
			.catch(() => {
				if (!signal.aborted) loadState = 'failed';
			});
	});

	// 마지막 변경 뒤 0.3초가 지나면 저장합니다(입력 중에 저장을 너무 자주 하지 않으려고 모아서 처리).
	const SAVE_DELAY_MS = 300;
	/**
	 * 아직 저장소에 넘기지 않은 변경과, 예약할 때 계산한 비교값입니다. 저장이 끝나면 이 비교값을 그대로
	 * 확인값으로 씁니다(다시 계산하면 그사이 바뀐 이미지 번호 때문에 같은 내용도 다르게 나올 수 있음).
	 */
	let pending: { plan: PlanData; print: string } | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	/** 저장 중인 요청 수 */
	let inFlight = 0;
	/** 자동 저장에 마지막으로 넘긴 내용과, 저장소가 저장을 확인한 내용(저장 시각 제외) */
	let scheduled = '';
	let confirmed = '';
	/** 이 탭 사정(저장하지 않은 변경, 끌기)으로 다른 탭의 변경을 미뤄 두었는지 */
	let syncWanted = false;

	// 저장 시각을 뺀 내용의 지문을 만드는 함수입니다.
	const fingerprint = createPlanFingerprint();

	// 변경 내용을 IndexedDB에 저장합니다.
	function persist({ plan, print }: { plan: PlanData; print: string }) {
		pending = null;
		inFlight += 1;
		// 다른 탭과 저장 순서를 비교하도록, 변경을 캡처한 때가 아니라 저장소에 쓰는 때의 시각을 붙입니다.
		const stamped = { ...plan, updatedAt: Date.now() };
		// 저장이 끝나면 확인값을 갱신하고, 그사이 새 변경이 있었으면 "저장 중"으로 둡니다.
		savePlan(stamped)
			.then(
				() => {
					knownUpdatedAt = Math.max(knownUpdatedAt, stamped.updatedAt);
					confirmed = print;
					saveStatus = pending ? 'saving' : 'saved';
				},
				// 실패한 변경은 confirmed와 달라 저장하지 않은 변경으로 남습니다(다른 탭 내용이 덮지 않음).
				() => (saveStatus = 'error')
			)
			.finally(() => {
				inFlight -= 1;
				if (syncWanted) void syncFromStorage();
			});
	}

	// 기다리는 중인 저장을 지금 바로 실행합니다.
	function flush() {
		clearTimeout(timer);
		if (pending) persist(pending);
	}

	// 바뀐 내용이 있을 때만 타이머를 다시 겁니다. 내용이 같은데 효과가 다시 돌 때(내 제품 목록을 다시 읽는 등)
	// 타이머를 지우면 저장이 멈추므로, 정리 함수로 타이머를 지우지 않고 화면을 떠날 때 flush합니다.
	$effect(() => {
		if (!session) return;
		const plan = session.toData();
		const current = fingerprint(plan);
		if (!scheduled) {
			scheduled = current;
			confirmed = current;
			return;
		}
		if (scheduled === current) return;
		scheduled = current;
		pending = { plan, print: current };
		untrack(() => (saveStatus = 'saving'));
		clearTimeout(timer);
		timer = setTimeout(flush, SAVE_DELAY_MS);
	});

	onDestroy(flush);

	/**
	 * 이 탭에 저장하지 않았거나(실패 포함) 저장 중인 변경, 끌고 있는 물건이 있으면 다른 탭 내용을
	 * 덮어 불러오지 않습니다.
	 */
	const busy = () =>
		!session || pending !== null || inFlight > 0 || scheduled !== confirmed || session.hasGesture;

	/**
	 * 다른 탭에서 저장하거나 지운 내용을 불러옵니다. 이 탭이 바쁘면 미뤄 두었다가 저장이나 끌기가 끝나면
	 * 다시 봅니다. 그사이 이 탭이 저장하면 그 내용이 최신이 됩니다(나중에 저장한 쪽이 남음).
	 */
	async function syncFromStorage() {
		if (busy()) {
			syncWanted = true;
			return;
		}
		syncWanted = false;
		let latest: PlanData | undefined;
		try {
			latest = await getPlan(id);
			// 배치도에 담긴 사본은 없는 내 제품만 채우므로, 다른 탭에서 고친 내 제품 정의를 저장소에서 다시 읽습니다.
			await listCustomProducts();
		} catch {
			return;
		}
		if (busy() || !session) {
			syncWanted = true;
			return;
		}
		if (!latest) {
			session = null;
			loadState = 'deleted';
			return;
		}
		if (latest.updatedAt <= knownUpdatedAt) return;
		knownUpdatedAt = latest.updatedAt;
		session.replaceWith(latest);
		// 불러온 내용을 다시 저장하지 않도록 자동 저장의 비교 기준을 맞춥니다.
		scheduled = confirmed = fingerprint(session.toData());
	}

	$effect(() =>
		// 다른 탭의 저장·삭제 알림을 받으면 내용을 다시 읽습니다. 이 탭이 이미 아는 시각이면 건너뜁니다.
		onPlanChange((change) => {
			// 내 제품 변경은 물건 목록(CatalogPanel)이 다시 읽습니다.
			if (change.type === 'products' || change.id !== id) return;
			if (change.type === 'saved' && change.updatedAt <= knownUpdatedAt) return;
			void syncFromStorage();
		})
	);

	// 끌기 중에 받은 변경은 끌기가 끝나면(옮기지 않고 놓은 경우 포함) 불러옵니다.
	$effect(() => {
		if (session && !session.hasGesture && syncWanted) void syncFromStorage();
	});

	function handleVisibility() {
		// 휴대폰에서 앱을 바꾸면 pagehide 없이 정리될 수 있어, 숨겨질 때 바로 저장합니다.
		if (document.visibilityState === 'hidden') flush();
		else void syncFromStorage();
	}

	// Ctrl/⌘+Z는 되돌리기, Ctrl/⌘+Shift+Z·Y는 다시 실행, Ctrl/⌘+D는 선택한 물건 복제입니다.
	function handleKeydown(event: KeyboardEvent) {
		if (!session || !(event.ctrlKey || event.metaKey)) return;
		// 입력란에서 누른 Ctrl+Z는 브라우저의 글자 되돌리기에 맡깁니다.
		if (event.target instanceof Element && event.target.matches('input, textarea, select')) return;
		// 대소문자와 상관없이 같은 키로 봅니다.
		const key = event.key.toLowerCase();
		if (key === 'z' && !event.shiftKey) {
			event.preventDefault();
			session.undo();
		} else if ((key === 'z' && event.shiftKey) || key === 'y') {
			event.preventDefault();
			session.redo();
		} else if (key === 'd' && !event.shiftKey && !event.altKey && session.selectedId) {
			// 브라우저의 북마크 추가(Ctrl+D)를 막고 복제합니다. 선택한 물건이 없으면 브라우저 동작을 그대로 둡니다.
			event.preventDefault();
			session.duplicateItem(session.selectedId);
		}
	}

	// 탭 제목: 배치도 이름을 넣어 탭마다 구분되게 합니다.
	const pageTitle = $derived(session ? `${session.savedName} 편집 | V` : '배치도 편집 | V');

	// 불러오지 못했을 때 보여 줄 제목과 설명입니다.
	const MESSAGES = {
		missing: ['배치도를 찾을 수 없습니다', '이 브라우저에 저장된 배치도만 열 수 있습니다.'],
		deleted: ['배치도가 삭제되었습니다', '다른 탭에서 이 배치도를 삭제했습니다.'],
		failed: [
			'배치도를 불러오지 못했습니다',
			'브라우저 저장소를 사용할 수 없는 상태입니다. 비공개 창이라면 일반 창에서 열어 주세요.'
		]
	} as const;
	// 상태에 맞는 문구를 고릅니다(알 수 없으면 "찾을 수 없음").
	const message = $derived(
		MESSAGES[loadState === 'deleted' || loadState === 'failed' ? loadState : 'missing']
	);
</script>

<!-- 탭 제목을 정하고 검색 엔진에는 노출하지 않습니다(noindex). -->
<PageMeta title={pageTitle} noindex />

<!-- 창에서 키보드·페이지 숨김/표시 이벤트를 받습니다(숨겨질 때 저장, 뒤로가기로 돌아오면 동기화). -->
<svelte:window
	onkeydown={handleKeydown}
	onpagehide={flush}
	onpageshow={(event) => {
		if (event.persisted) void syncFromStorage();
	}}
/>
<svelte:document onvisibilitychange={handleVisibility} />

<!-- 준비되면 편집 화면을, 불러오는 중이면 안내를, 그 밖에는 오류 안내와 목록으로 가는 링크를 보여 줍니다. -->
{#if session && loadState === 'ready'}
	<div class="editor">
		<!-- 키보드 사용자가 도구 모음을 건너뛰고 도면으로 바로 갈 수 있는 링크 -->
		<a class="skip-link" href="#stage">배치도로 바로가기</a>
		<EditorToolbar {session} {saveStatus} />
		<!-- 가운데 도면을 중심으로 왼쪽은 물건 목록, 오른쪽은 선택한 물건 또는 방 설정·점검·물건 목록입니다. -->
		<main class="workspace">
			<h1 class="sr-only">{session.savedName} 편집</h1>
			<aside class="side" aria-label="물건 목록"><CatalogPanel {session} /></aside>
			<section id="stage" class="center" aria-label="배치도" tabindex="-1">
				<FloorPlan {session} />
			</section>
			<aside class="side right" aria-label="속성과 점검">
				{#if session.selected}
					<!-- 선택한 물건이 바뀌면 입력란을 새로 그려 이전 값이 남지 않게 합니다. -->
					{#key session.selected.id}
						<ItemForm {session} item={session.selected} />
					{/key}
				{:else}
					<RoomForm {session} />
					<UnderlayForm {session} />
				{/if}
				<ReviewPanel {session} />
				<ItemList {session} />
			</aside>
		</main>
		<!-- 스크린리더에만 읽히는 안내문(예: "책상을 추가했습니다") -->
		<p class="sr-only" role="status">{session.announcement}</p>
	</div>
{:else if loadState === 'loading'}
	<main class="message" aria-busy="true"><h1>배치도를 불러오는 중입니다</h1></main>
{:else}
	<main class="message">
		<h1>{message[0]}</h1>
		<p>{message[1]}</p>
		<Button variant="primary" href={resolve('/')}>배치도 목록으로</Button>
	</main>
{/if}

<style>
	/* 넓은 화면은 3열(물건 목록·도면·속성), 1100px 이하에서는 위아래로 쌓습니다. */

	.editor {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		height: 100dvh;
	}

	.workspace {
		display: grid;
		grid-template-columns: 16rem minmax(0, 1fr) 21rem;
		min-height: 0;
	}

	.side {
		min-width: 0;
		overflow-y: auto;
	}

	.side:first-of-type {
		border-right: 1px solid var(--line);
	}

	.side.right {
		border-left: 1px solid var(--line);
	}

	.center {
		min-width: 0;
		min-height: 0;
		outline: none;
	}

	.message {
		display: grid;
		align-content: center;
		justify-items: start;
		gap: 1rem;
		min-height: 100dvh;
		padding: var(--shell);
	}

	.message h1 {
		font-family: var(--font-display);
		font-size: clamp(2rem, 5vw, 3.5rem);
		letter-spacing: -0.03em;
		line-height: 1.1;
	}

	@media (width <= 1100px) {
		.editor {
			display: block;
			height: auto;
		}

		.workspace {
			display: flex;
			flex-direction: column;
		}

		.side {
			overflow: visible;
		}

		.side:first-of-type {
			max-height: 34svh;
			overflow-y: auto;
			border-right: 0;
			border-bottom: 1px solid var(--line);
		}

		.side.right {
			border-left: 0;
			border-top: 1px solid var(--line);
		}

		.center {
			height: 68svh;
			min-height: 22rem;
		}
	}
</style>
