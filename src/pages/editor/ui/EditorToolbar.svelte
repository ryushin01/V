<script lang="ts">
	// 편집 화면 위쪽 도구 모음입니다. 배치도 이름, 저장 상태, 되돌리기·공유·내보내기·그림 저장·단축키 안내, 테마·X-ray 전환을 둡니다.
	import { resolve } from '$app/paths';
	// 파일 내려받기, 공용 화면 부품, 공유 링크 만들기·PNG 만들기 함수, 테마·X-ray 스위치입니다.
	import { downloadBlob, downloadText } from '#shared/lib/file';
	import { BrandMark, Button, Dialog, Icon, LiveMessage } from '#shared/ui';
	import { encodePlan, renderPlanImage, stringifyPlan } from '#entities/plan';
	import { ThemeToggle } from '#features/toggle-theme';
	import { xray, XrayToggle } from '#features/toggle-xray';
	import type { EditorSession } from '../model/session.svelte';

	// 저장 상태: 저장됨 / 저장 중 / 오류.
	type SaveStatus = 'saved' | 'saving' | 'error';

	// session: 편집 세션, saveStatus: 부모(EditorPage)가 알려 주는 저장 상태.
	let { session, saveStatus }: { session: EditorSession; saveStatus: SaveStatus } = $props();

	// 단축키 안내 대화상자가 열려 있는지.
	let helpOpen = $state(false);

	// 저장 상태를 화면에 보여 줄 글자.
	const SAVE_LABEL: Record<SaveStatus, string> = {
		saved: '저장됨',
		saving: '저장 중',
		error: '저장 실패: 파일로 내보내 보관해 주세요'
	};

	// 단축키 안내 표(키, 동작).
	const SHORTCUTS = [
		['방향키', '선택한 물건 10cm 이동'],
		['Shift + 방향키', '1cm 이동'],
		['R / Shift + R', '15° 회전 / 반대로 회전'],
		['Delete', '삭제'],
		['Ctrl(⌘) + D', '선택한 물건 복제'],
		['Enter', '이름과 수치 입력으로 이동'],
		['Ctrl(⌘) + Z', '되돌리기'],
		['Ctrl(⌘) + Shift + Z', '다시 하기'],
		['Esc', '끌던 동작 취소'],
		['Shift + 끌기', '격자 맞춤 없이 이동']
	] as const;

	// 공유 대화상자의 열림 여부, 만든 링크 주소, 안내 문구.
	let shareOpen = $state(false);
	let shareUrl = $state('');
	let shareStatus = $state('');
	/** 메신저에 따라 이보다 긴 주소가 잘릴 수 있습니다. */
	const LONG_LINK = 2000;

	// 공유 링크를 만들어 대화상자를 엽니다. 배치도를 압축·인코딩한 값을 주소의 # 뒤에 붙입니다(서버로 가지 않음).
	async function openShare() {
		shareUrl = '';
		shareStatus = '';
		shareOpen = true;
		try {
			const token = await encodePlan(session.toData());
			shareUrl = `${new URL(resolve('/shared'), location.origin).href}#${token}`;
		} catch {
			shareStatus = '링크를 만들지 못했습니다. JSON 내보내기를 이용해 주세요.';
		}
	}

	// 링크를 클립보드에 복사합니다. 브라우저가 막으면 직접 복사하라고 안내합니다.
	async function copyShare() {
		try {
			await navigator.clipboard.writeText(shareUrl);
			shareStatus = '링크를 복사했습니다.';
		} catch {
			shareStatus = '자동 복사가 막혀 있습니다. 위 입력란의 주소를 직접 복사해 주세요.';
		}
	}

	/** 파일 이름에 쓸 수 없는 글자를 바꾼 배치도 이름 */
	const fileName = $derived(session.savedName.replace(/[\\/:*?"<>|]/g, '_'));

	// 배치도를 JSON 파일로 내려받습니다.
	function exportFile() {
		downloadText(`${fileName}.json`, stringifyPlan(session.toData()));
		session.announcement = 'JSON 파일로 내보냈습니다.';
	}

	// 그림을 만드는 중인지(중복 클릭을 막음).
	let drawing = $state(false);

	/** 지금 테마·X-ray 색 그대로 방 전체를 PNG로 내려받습니다(금액은 그림에 없음). */
	async function exportImage() {
		if (drawing) return;
		drawing = true;
		try {
			// 지금 테마의 종이색을 읽어 그림 배경색으로 씁니다.
			const background = getComputedStyle(document.documentElement)
				.getPropertyValue('--paper')
				.trim();
			const blob = await renderPlanImage(session.toData(), { xray: xray.on, background });
			downloadBlob(`${fileName}.png`, blob);
			session.announcement = '평면도를 PNG 그림으로 저장했습니다.';
		} catch {
			session.announcement = '그림을 만들지 못했습니다. 내보내기로 파일을 받아 주세요.';
		} finally {
			drawing = false;
		}
	}
</script>

<!-- 로고(목록으로) · 이름 입력 · 저장 상태 · 동작 버튼 순서입니다. -->
<header class="toolbar">
	<a class="mark" href={resolve('/')} aria-label="V 배치도 목록으로"><BrandMark /></a>
	<div class="name">
		<!-- 이름 입력란: 눈에는 안 보이는 레이블을 스크린리더용으로 둡니다. 입력란을 떠나면 이름을 확정합니다. -->
		<label class="sr-only" for="plan-name">배치도 이름</label>
		<input
			id="plan-name"
			type="text"
			maxlength="60"
			autocomplete="off"
			bind:value={session.name}
			onblur={() => session.commitName()}
		/>
	</div>
	<!-- 저장 상태는 바뀔 때마다 읽으면 이동 안내와 겹치므로 화면에만 보이고, 실패만 따로 알립니다. -->
	<p class={['status measure', { failed: saveStatus === 'error' }]}>
		{SAVE_LABEL[saveStatus]}
	</p>
	<!-- 저장 실패만 스크린리더에 알립니다. -->
	<LiveMessage
		srOnly
		message={saveStatus === 'error'
			? '저장하지 못했습니다. 내보내기로 파일을 받아 보관해 주세요.'
			: ''}
	/>
	<!-- 아이콘만 있는 버튼은 aria-label로 이름을 붙입니다. 되돌릴 것이 없으면 비활성화합니다. -->
	<div class="actions">
		<Button
			size="sm"
			aria-label="되돌리기"
			title="되돌리기"
			disabled={!session.canUndo}
			onclick={() => session.undo()}
		>
			<Icon name="undo" />
		</Button>
		<Button
			size="sm"
			aria-label="다시 하기"
			title="다시 하기"
			disabled={!session.canRedo}
			onclick={() => session.redo()}
		>
			<Icon name="redo" />
		</Button>
		<Button size="sm" onclick={openShare}><Icon name="share" size={16} /> 공유</Button>
		<Button size="sm" onclick={exportFile}><Icon name="download" size={16} /> 내보내기</Button>
		<Button size="sm" disabled={drawing} onclick={exportImage}>
			<Icon name="image" size={16} /> 그림 저장
		</Button>
		<Button
			size="sm"
			aria-label="단축키 안내"
			title="단축키 안내"
			onclick={() => (helpOpen = true)}
		>
			<Icon name="keyboard" />
		</Button>
		<XrayToggle />
		<ThemeToggle />
	</div>
</header>

<!-- 공유 대화상자: 주소 입력란(읽기 전용, 선택하면 전체 선택)과 복사 버튼, 상태 안내(role=status). -->
<Dialog bind:open={shareOpen} title="공유 링크">
	<p class="share-note">
		받은 사람은 이 배치를 보고 자기 브라우저로 복사할 수 있습니다. 금액은 링크에 넣지 않습니다.
	</p>
	<div class="share-field">
		<label for="share-url">주소</label>
		<input
			id="share-url"
			type="text"
			readonly
			value={shareUrl}
			onfocus={(event) => event.currentTarget.select()}
		/>
	</div>
	{#if shareUrl.length > LONG_LINK}
		<p class="share-note">주소가 길어 일부 메신저에서 잘릴 수 있습니다.</p>
	{/if}
	<p class="share-status" role="status">{shareStatus}</p>
	{#snippet actions()}
		<Button onclick={() => (shareOpen = false)}>닫기</Button>
		<Button variant="primary" disabled={!shareUrl} onclick={copyShare}>복사</Button>
	{/snippet}
</Dialog>

<!-- 단축키 안내 대화상자: 정의 목록(dl)으로 키와 동작을 짝지어 보여 줍니다. -->
<Dialog bind:open={helpOpen} title="키보드 조작">
	<dl class="keys">
		{#each SHORTCUTS as [key, action] (key)}
			<div>
				<dt class="measure">{key}</dt>
				<dd>{action}</dd>
			</div>
		{/each}
	</dl>
	{#snippet actions()}
		<Button variant="primary" onclick={() => (helpOpen = false)}>닫기</Button>
	{/snippet}
</Dialog>

<style>
	/* 도구 모음은 좁아지면 줄바꿈하고, 버튼은 조작 크기를 44px 안팎으로 유지합니다. */

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		min-height: 3.5rem;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid var(--line);
	}

	.mark {
		display: inline-flex;
		align-items: flex-end;
		gap: 0.1875rem;
		min-width: 2.75rem;
		min-height: 2.75rem;
		padding: 0.5rem;
		font-family: var(--font-display);
		font-size: 1.5rem;
		font-weight: 500;
		line-height: 1.1;
		color: inherit;
		text-decoration: none;
	}

	.name {
		flex: 1 1 10rem;
		min-width: 0;
		max-width: 26rem;
	}

	input {
		width: 100%;
		min-height: 2.5rem;
		padding: 0 0.625rem;
		border: 1px solid transparent;
		border-radius: var(--radius-field);
		font-size: 1rem;
		font-weight: 500;
		color: var(--ink);
		background: transparent;
	}

	input:hover {
		border-color: var(--control);
	}

	.status {
		white-space: nowrap;
	}

	.status.failed {
		color: var(--accent-deep);
		white-space: normal;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem;
		margin-left: auto;
	}

	.share-note,
	.share-status {
		font-size: 0.9375rem;
		color: var(--ink-2);
	}

	.share-field {
		display: grid;
		gap: 0.25rem;
		margin-block: 0.75rem;
	}

	.share-field label {
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	.share-field input {
		border-color: var(--control);
		font-family: var(--font-mono);
		font-size: 0.8125rem;
	}

	.keys {
		display: grid;
		gap: 0.5rem;
		margin: 0;
	}

	.keys div {
		display: grid;
		grid-template-columns: minmax(0, 11rem) minmax(0, 1fr);
		gap: 0.75rem;
	}

	.keys dd {
		margin: 0;
		font-size: 0.9375rem;
	}
</style>
