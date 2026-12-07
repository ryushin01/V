<script lang="ts">
	// 첫 화면입니다. 소개(히어로)·과정(BuildStage)·점검·내 배치도 목록을 한 페이지로 보여 주고, 새 배치도 만들기·예시로 시작하기·
	// 파일/백업 가져오기·전체 백업 내보내기·복제·삭제를 맡습니다. 모든 데이터는 이 브라우저(IndexedDB)에만 있습니다.
	import { onMount } from 'svelte';
	import { on } from 'svelte/events';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { SITE } from '#shared/config';
	import { Button, Dialog, Icon, LiveMessage, PageMeta } from '#shared/ui';
	import {
		BACKUP_FILE_MAX_BYTES,
		copyPlan,
		createEmptyPlan,
		createSamplePlan,
		CustomProductLimitError,
		deletePlan,
		listCustomProducts,
		listPlans,
		onPlanChange,
		parseImportFile,
		PlanPreview,
		restoreBackup,
		savePlan,
		splitBackup,
		type CatalogEntry,
		type PlanData
	} from '#entities/plan';
	import { xray } from '#features/toggle-xray';
	import { particle } from '#shared/lib/josa';
	import { downloadText, readTextFile } from '#shared/lib/file';
	import { protectStorage } from '#shared/lib/storage';
	import { reveal } from '#shared/lib/reveal';
	import { ScrollTracker } from '../model/scroll.svelte';
	import BuildStage from './BuildStage.svelte';
	import HeroRulers from './HeroRulers.svelte';
	import HomeIntro from './HomeIntro.svelte';
	import PageScale from './PageScale.svelte';
	import SiteNav from './SiteNav.svelte';

	// 히어로에 보여 줄 예시 배치도와 스크롤 추적기.
	const heroPlan = createSamplePlan();
	const tracker = new ScrollTracker();

	onMount(() => tracker.start());

	// 히어로 도면 영역의 크기(px)와, 포인터가 가리키는 방 좌표(cm)입니다(방 밖이면 null).
	let areaWidth = $state(0);
	let areaHeight = $state(0);
	let measure = $state<{ px: number; py: number; x: number; y: number } | null>(null);

	/** 도면 위 포인터 위치를 방 기준 cm로 바꿉니다. 도면 여백과 방 밖은 표시하지 않습니다. */
	function trackMeasure(event: PointerEvent & { currentTarget: HTMLElement }) {
		const rect = event.currentTarget.getBoundingClientRect();
		const { width, depth } = heroPlan.room;
		// 도면은 여백 8cm씩을 더한 크기로 영역 안에 맞춰 그려지므로, 같은 계산으로 화면 좌표를 방 좌표로 되돌립니다.
		const scale = Math.min(areaWidth / (width + 16), areaHeight / (depth + 16));
		const px = event.clientX - rect.left;
		const py = event.clientY - rect.top;
		const x = (px - (areaWidth - scale * (width + 16)) / 2) / scale - 8;
		const y = (py - (areaHeight - scale * (depth + 16)) / 2) / scale - 8;
		measure = x >= 0 && y >= 0 && x <= width && y <= depth ? { px, py, x, y } : null;
	}

	// plans: 저장된 배치도 목록. status: 불러오기 상태. importError·actionError·notice: 결과 안내 문구.
	let plans = $state.raw<PlanData[]>([]);
	let status = $state<'loading' | 'ready' | 'failed'>('loading');
	let importError = $state('');
	let actionError = $state('');
	/** 백업·복제처럼 이 화면에 머무는 동작의 결과 안내 */
	let notice = $state('');
	// 연속 클릭 방지용 잠금 표시들(가져오기·내보내기·복제·새로 만들기).
	let importing = false;
	let exporting = false;
	/** 저장된 내 제품 수. 배치도가 없어도 내 제품이 있으면 전체 백업을 둡니다. */
	let productCount = $state(0);
	let copying = false;
	// 삭제 확인 대화상자가 가리키는 배치도와 열림 여부.
	let pendingDelete = $state.raw<PlanData | null>(null);
	let deleteOpen = $state(false);
	let fileInput = $state<HTMLInputElement>();
	let creating = false;

	/** 다시 읽기가 겹치면(처음 읽기와 다른 탭 알림 등) 마지막 요청의 결과만 씁니다. */
	let refreshRun = 0;

	async function refresh() {
		// 이 요청의 번호를 기억해 두었다가, 더 늦게 시작한 요청이 있으면 결과를 버립니다.
		const run = (refreshRun += 1);
		try {
			const list = await listPlans();
			// 미리보기가 배치도에 담긴 옛 사본 대신 저장소의 최신 내 제품 정의로 그리게 합니다.
			const products = await listCustomProducts().catch(() => []);
			if (run !== refreshRun) return;
			productCount = products.length;
			plans = list;
			status = 'ready';
		} catch {
			if (run === refreshRun) status = 'failed';
		}
	}

	// 화면이 뜨면 목록을 읽습니다.
	onMount(refresh);

	/** 다른 탭에서 배치도를 저장·삭제하면 목록을 다시 읽습니다. 숨겨진 동안에는 다시 보일 때 한 번만 읽습니다. */
	onMount(() => {
		// stale: 숨겨진 동안 다른 탭의 변경이 있었는지. 300ms 뒤에 한 번만 다시 읽어 알림이 몰려도 부담이 적습니다.
		let stale = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		const stop = onPlanChange((change) => {
			if (change.type === 'products') return;
			if (document.visibilityState !== 'visible') {
				stale = true;
				return;
			}
			clearTimeout(timer);
			timer = setTimeout(refresh, 300);
		});
		// svelte/events의 on()은 이벤트를 걸고 떼는 함수를 돌려줍니다(removeEventListener를 따로 쓰지 않음).
		const off = on(document, 'visibilitychange', () => {
			if (document.visibilityState !== 'visible' || !stale) return;
			stale = false;
			void refresh();
		});
		return () => {
			stop();
			off();
			clearTimeout(timer);
		};
	});

	// 새 배치도를 저장하고 편집 화면으로 이동합니다. 실패하면 안내만 하고 다시 시도할 수 있게 잠금을 풉니다.
	async function openNewPlan(make: () => PlanData) {
		if (creating) return;
		creating = true;
		actionError = '';
		// 배치도는 이 브라우저에만 있으므로 브라우저가 저장소를 지우지 않도록 요청합니다.
		void protectStorage();
		try {
			const plan = make();
			await savePlan(plan);
			await goto(resolve('/plans/[id]', { id: plan.id }));
		} catch {
			creating = false;
			actionError = '배치도를 저장하지 못했습니다. 비공개 창이라면 일반 창에서 열어 주세요.';
		}
	}

	/** 배치도 파일이면 새 배치도로 열고, 백업 파일이면 모두 가져와 목록에 둡니다. */
	async function importFile(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		input.value = '';
		if (!file || importing) return;
		// 읽기 전에 잠가, 읽는 동안 같은 파일을 또 골라도 두 번 가져오지 않습니다.
		importing = true;
		importError = '';
		notice = '';
		try {
			const read = await readTextFile(file, BACKUP_FILE_MAX_BYTES);
			if (!read.ok) {
				importError = read.error;
				return;
			}
			const parsed = parseImportFile(read.text);
			if (!parsed.ok) {
				importError = parsed.error;
				return;
			}
			if (parsed.kind === 'plan') {
				await openNewPlan(() => parsed.plan);
				return;
			}
			void protectStorage();
			await restoreBackup(parsed.plans, parsed.products);
			await refresh();
			const skipped = parsed.skipped > 0 ? ` 읽을 수 없어 건너뛴 항목 ${parsed.skipped}개.` : '';
			notice = `백업에서 배치도 ${parsed.plans.length}개와 내 제품 ${parsed.products.length}개를 가져왔습니다.${skipped}`;
		} catch (error) {
			importError =
				error instanceof CustomProductLimitError
					? `${error.message} 가져오면 ${error.total}개가 되어 가져오지 않았습니다.`
					: '백업을 저장하지 못했습니다. 저장 공간이 부족하거나 비공개 창일 수 있습니다.';
		} finally {
			importing = false;
		}
	}

	/**
	 * 이 브라우저의 모든 배치도(평면도 이미지 포함)와 내 제품을 백업 파일로 내려받습니다. 보통은 파일 하나이고,
	 * 다시 가져올 수 있는 한도(배치도 500개, 256MB)를 넘으면 빠짐없이 여러 파일로 나눕니다. 내 제품을 읽지
	 * 못하면 빠진 백업이 되므로 내려받지 않습니다.
	 */
	async function exportBackup() {
		if (exporting) return;
		exporting = true;
		importError = '';
		actionError = '';
		notice = '';
		try {
			let all: PlanData[];
			let products: CatalogEntry[];
			try {
				[all, products] = await Promise.all([listPlans(), listCustomProducts()]);
			} catch {
				actionError =
					'브라우저 저장소를 읽지 못해 백업하지 않았습니다. 잠시 뒤 다시 시도해 주세요.';
				return;
			}
			// 한도를 넘으면 여러 파일로 나뉩니다. 파일 이름에 날짜(예: 2026-12-08)와 번호를 붙입니다.
			const files = splitBackup(all, products);
			const date = new Intl.DateTimeFormat('sv-SE').format(new Date());
			files.forEach((text, index) =>
				downloadText(
					files.length === 1 ? `v-backup-${date}.json` : `v-backup-${date}-${index + 1}.json`,
					text
				)
			);
			const counts = `배치도 ${all.length}개와 내 제품 ${products.length}개를`;
			notice =
				files.length === 1
					? `${counts} 백업 파일로 내려받았습니다.`
					: `${counts} 백업 파일 ${files.length}개로 나눠 내려받았습니다. 옮길 때 모두 불러와 주세요.`;
		} finally {
			exporting = false;
		}
	}

	async function duplicate(plan: PlanData) {
		if (copying) return;
		copying = true;
		actionError = '';
		notice = '';
		try {
			const copy = copyPlan(plan);
			await savePlan(copy);
			await refresh();
			notice = `‘${copy.name}’${particle(copy.name, '을', '를')} 만들었습니다.`;
		} catch {
			actionError = '배치도를 복제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
		} finally {
			copying = false;
		}
	}

	function askDelete(plan: PlanData) {
		pendingDelete = plan;
		deleteOpen = true;
	}

	async function confirmDelete() {
		if (!pendingDelete) return;
		actionError = '';
		try {
			await deletePlan(pendingDelete.id);
			await refresh();
		} catch {
			actionError = '배치도를 삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
		}
		deleteOpen = false;
		pendingDelete = null;
	}

	/** 날짜로 바꿀 수 없는 시각(손상된 기록)이면 비워 목록이 멈추지 않게 합니다. */
	const formatDate = (time: number) =>
		Number.isFinite(new Date(time).getTime())
			? new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(time)
			: '';

	const CHECKS = [
		['겹침과 문', '회전한 물건끼리의 겹침, 문이 여닫히는 공간, 방 밖으로 나간 물건을 찾습니다.'],
		['동선', '문에서 좌석까지 폭 60cm로 걸어갈 수 있는지, 의자를 뒤로 뺄 수 있는지 확인합니다.'],
		['시청 거리', 'TV 크기에 맞는 권장 거리와 모니터까지의 거리를 재 줍니다.'],
		['전력과 구 수', '소비 전력, 멀티탭 구 수, 콘센트까지 닿는 케이블 길이를 계산합니다.'],
		['키보드만으로', '방향키로 1cm까지 옮기고 회전합니다. 결과는 음성으로도 안내합니다.']
	] as const;
</script>

<PageMeta title={SITE.title} />

<a class="skip-link" href="#plans">내 배치도로 바로가기</a>
<SiteNav {tracker} />
<PageScale {tracker} />
<HomeIntro />

<main>
	<section class="hero" data-section="소개">
		<HeroRulers />
		<figure class="drawing">
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div
				class="plan-area"
				bind:clientWidth={areaWidth}
				bind:clientHeight={areaHeight}
				onpointermove={trackMeasure}
				onpointerleave={() => (measure = null)}
			>
				<PlanPreview
					plan={heroPlan}
					xray={xray.on}
					label="왼쪽 벽 쪽에 책상과 모니터, 오른쪽 벽 쪽에 TV장, 가운데에 소파를 놓은 방의 평면도"
				/>
				{#if measure}
					<span class="line h" style:top={`${measure.py}px`} aria-hidden="true"></span>
					<span class="line v" style:left={`${measure.px}px`} aria-hidden="true"></span>
					<span
						class="coords measure"
						style:top={`${measure.py + 10}px`}
						style:left={`${measure.px + 10}px`}
						aria-hidden="true"
					>
						X {Math.round(measure.x)} · Y {Math.round(measure.y)} cm
					</span>
				{/if}
			</div>
			<figcaption class="measure">460 × 380 cm</figcaption>
		</figure>
		<div class="title">
			<p class="measure" lang="en">DESK · GAMING SETUP PLANNER</p>
			<h1 class="display-1">자로 재고<br />놓으세요.</h1>
			<p class="hint">
				<span class="dot" aria-hidden="true"></span>
				<span><b lang="en">X-ray</b>를 켜면 도면 아래의 치수와 케이블이 드러납니다.</span>
			</p>
		</div>
		<div class="lead">
			<p>
				책상, 모니터, PC, 게임기, 의자, TV, 오디오, 콘센트를 실제 크기로 배치하고 동선과 전력까지
				점검합니다.
			</p>
			<div class="cta">
				<Button variant="primary" arrow onclick={() => openNewPlan(createEmptyPlan)}>
					새 배치도 만들기
				</Button>
				<Button onclick={() => openNewPlan(createSamplePlan)}>예시로 시작하기</Button>
			</div>
		</div>
	</section>

	<BuildStage {tracker} plan={heroPlan} />

	<section id="checks" class="checks" aria-labelledby="checks-heading" data-section="점검">
		<h2 id="checks-heading" class="display-2" {@attach reveal}>놓는 순간 점검합니다.</h2>
		<ul>
			{#each CHECKS as [title, body], index (title)}
				<li {@attach reveal} style:--i={index}>
					<h3 class="display-4">{title}</h3>
					<p>{body}</p>
				</li>
			{/each}
		</ul>
	</section>

	<section
		id="plans"
		class="plans"
		aria-labelledby="plans-heading"
		tabindex="-1"
		data-section="내 배치도"
	>
		<div class="plans-head">
			<h2 id="plans-heading" class="display-2">내 배치도</h2>
			<div class="head-actions">
				<input
					bind:this={fileInput}
					type="file"
					accept="application/json,.json"
					hidden
					onchange={importFile}
				/>
				{#if plans.length > 0 || productCount > 0}
					<Button onclick={exportBackup}><Icon name="download" size={16} /> 전체 백업</Button>
				{/if}
				<Button onclick={() => fileInput?.click()}
					><Icon name="upload" size={16} /> JSON 불러오기</Button
				>
			</div>
		</div>
		<LiveMessage message={importError} gap="1rem" />
		<LiveMessage message={actionError} gap="1rem" />
		<LiveMessage role="status" message={notice} gap="1rem" />
		<LiveMessage
			message={status === 'failed'
				? '브라우저 저장소를 사용할 수 없습니다. 비공개 창이라면 일반 창에서 열어 주세요.'
				: ''}
			gap="1rem"
		/>

		{#if status === 'failed'}
			<!-- 안내는 위의 상태 메시지 영역에 있습니다. -->
		{:else if status === 'ready' && plans.length === 0}
			<p class="empty">
				아직 저장한 배치도가 없습니다. 이 브라우저에만 저장되며 서버로 보내지 않습니다.
			</p>
		{:else}
			<ul class="grid">
				{#each plans as plan (plan.id)}
					<li class="card">
						<a href={resolve('/plans/[id]', { id: plan.id })}>
							<span class="thumb">
								<PlanPreview {plan} />
							</span>
							<span class="title-text">{plan.name}</span>
							<span class="measure">
								{plan.room.width}×{plan.room.depth}cm · 물건 {plan.items.length}개 · {formatDate(
									plan.updatedAt
								)}
							</span>
						</a>
						<div class="card-actions">
							<Button size="sm" aria-label={`${plan.name} 복제`} onclick={() => duplicate(plan)}>
								<Icon name="copy" size={16} /> 복제
							</Button>
							<Button
								size="sm"
								variant="danger"
								aria-label={`${plan.name} 삭제`}
								onclick={() => askDelete(plan)}
							>
								<Icon name="trash" size={16} /> 삭제
							</Button>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="closing" aria-labelledby="closing-heading" data-section="시작">
		<h2 id="closing-heading" class="display-1" {@attach reveal}>옮기기 전에,<br />재 보세요.</h2>
		<Button variant="primary" arrow onclick={() => openNewPlan(createEmptyPlan)}
			>빈 방에서 시작하기</Button
		>
	</section>
</main>

<footer class="foot measure">
	<span>배치도는 이 브라우저에만 저장되며 서버로 보내지 않습니다.</span>
	<a href="https://github.com/ryushin01/V" rel="noreferrer">GitHub</a>
</footer>

<Dialog bind:open={deleteOpen} title="배치도를 삭제할까요?">
	<p>
		‘{pendingDelete?.name}’{particle(pendingDelete?.name ?? '', '을', '를')} 삭제하면 되돌릴 수 없습니다.
	</p>
	{#snippet actions()}
		<Button onclick={() => (deleteOpen = false)}>취소</Button>
		<Button variant="danger" onclick={confirmDelete}>삭제</Button>
	{/snippet}
</Dialog>

<style>
	main {
		padding-inline: calc(var(--shell) + 1rem) var(--shell);
	}

	.hero {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
		grid-template-rows: minmax(0, 1fr) auto;
		gap: 1.5rem clamp(2rem, 4vw, 4rem);
		min-height: 100svh;
		margin-inline: calc((var(--shell) + 1rem) * -1) calc(var(--shell) * -1);
		padding: calc(var(--nav-h) + 3.5rem) var(--shell) 3rem calc(var(--shell) + 1rem);
	}

	.drawing {
		position: relative;
		grid-column: 2;
		grid-row: 1;
		place-self: end end;
		z-index: 2;
		display: grid;
		gap: 0.5rem;
		width: min(100%, 62svh);
		margin: 0;
		aspect-ratio: 46 / 41;
		grid-template-rows: minmax(0, 1fr) auto;
	}

	.plan-area {
		position: relative;
		min-height: 0;
	}

	.line {
		position: absolute;
		background: var(--accent);
		opacity: 0.7;
		pointer-events: none;
	}

	.line.h {
		right: 0;
		left: 0;
		height: 1px;
	}

	.line.v {
		top: 0;
		bottom: 0;
		width: 1px;
	}

	.coords {
		position: absolute;
		padding: 3px 6px;
		border: 1px solid var(--line);
		border-radius: 4px;
		white-space: nowrap;
		color: var(--ink);
		background: var(--paper);
		pointer-events: none;
	}

	.title {
		position: relative;
		z-index: 2;
		grid-column: 1;
		grid-row: 1 / 3;
		align-self: end;
		display: grid;
		justify-items: start;
		gap: 1rem;
	}

	.hint {
		display: inline-flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 2.75rem;
		padding: 0.25rem 1rem 0.25rem 0.75rem;
		border: 1px solid var(--line);
		border-radius: 0;
		font-size: 0.9375rem;
		color: var(--ink-2);
		background: var(--paper);
	}

	.hint b {
		font-weight: 500;
		color: var(--ink);
	}

	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--accent);
	}

	.lead {
		position: relative;
		z-index: 2;
		grid-column: 2;
		grid-row: 2;
		display: grid;
		gap: 1.5rem;
		font-size: clamp(1.0625rem, 1.4vw, 1.3125rem);
		color: var(--ink-2);
	}

	.cta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.625rem;
		font-size: 1rem;
		color: var(--ink);
	}

	.checks {
		padding-block: 8rem 6rem;
		scroll-margin-top: var(--nav-h);
	}

	.checks ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
		gap: 2rem;
		margin-top: 3.5rem;
	}

	.checks li {
		padding-top: 20px;
		border-top: 1px solid var(--line);
	}

	.checks p {
		margin-top: 0.75rem;
		color: var(--ink-2);
	}

	.plans {
		padding-block: 2rem 6rem;
		outline: none;
		scroll-margin-top: calc(var(--nav-h) + 2rem);
	}

	.head-actions,
	.card-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}

	.plans-head {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 2rem;
	}

	.empty {
		padding-top: 20px;
		border-top: 1px solid var(--line);
		color: var(--ink-2);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr));
		gap: 1.25rem;
	}

	.card {
		display: grid;
		justify-items: start;
		gap: 0.75rem;
		padding: 0.75rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-media);
		background: var(--paper-2);
	}

	.card a {
		display: grid;
		gap: 0.25rem;
		width: 100%;
		color: inherit;
		text-decoration: none;
	}

	.thumb {
		display: block;
		aspect-ratio: 4 / 3;
		margin-bottom: 0.5rem;
		padding: 0.5rem;
		border-radius: var(--radius-field);
		background: var(--paper-2);
	}

	.title-text {
		font-size: 1.125rem;
		font-weight: 500;
	}

	.card a:hover .title-text {
		color: var(--accent-deep);
	}

	.closing {
		display: grid;
		justify-items: start;
		gap: 2rem;
		padding-block: 8rem;
		border-top: 1px solid var(--line);
	}

	.foot {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.5rem 1.5rem;
		padding: 1.5rem var(--shell) 1.5rem calc(var(--shell) + 1rem);
		border-top: 1px solid var(--line);
	}

	.foot a {
		display: inline-flex;
		align-items: center;
		min-height: 1.5rem;
		color: var(--ink);
	}

	@media (width <= 767px) {
		main {
			padding-inline: var(--shell);
		}

		.hero {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto;
			min-height: auto;
			margin-inline: calc(var(--shell) * -1);
			padding: 6rem var(--shell) 3rem;
		}

		.drawing,
		.title,
		.lead {
			grid-column: 1;
			grid-row: auto;
			width: 100%;
		}

		.title {
			order: -1;
		}

		.foot {
			padding-inline: var(--shell);
		}
	}
</style>
