<script lang="ts">
	// 평면도 이미지 설정입니다. 실제 집 도면 사진을 배치도 아래에 깔고, 크기(축척)·위치·불투명도를 맞춥니다.
	import { Button, Dialog, Icon, LiveMessage, NumberField } from '#shared/ui';
	import { loadImage, validateImageFile } from '../lib/load-image';
	import type { EditorSession } from '../model/session.svelte';

	let { session }: { session: EditorSession } = $props();

	// fileInput: 숨겨 둔 파일 선택 입력란. error: 오류 문구. realLength: 축척 맞출 때 입력하는 실제 길이(cm).
	let fileInput = $state<HTMLInputElement>();
	let error = $state('');
	let realLength = $state(100);

	const image = $derived(session.underlay);
	// 이미지의 실제 가로(cm) = 픽셀 수 × 1픽셀당 cm.
	const width = $derived(image ? image.pixelWidth * image.cmPerPixel : 0);
	// 축척 맞추기 중인지, 도면에서 몇 번째 점까지 찍었는지.
	const calibrating = $derived(session.calibration !== null);
	const pointCount = $derived(session.calibration?.points.length ?? 0);

	async function handleFile(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		// 같은 파일을 다시 골라도 change 이벤트가 나도록 값을 비웁니다.
		input.value = '';
		if (!file) return;
		// 형식·크기를 먼저 검사해 문제가 있으면 오류 문구를 보이고 멈춥니다.
		const invalid = validateImageFile(file);
		error = invalid ?? '';
		if (invalid) return;
		try {
			session.setUnderlay(await loadImage(file));
		} catch {
			error = '이미지를 읽지 못했습니다. 다른 파일을 골라 주세요.';
		}
	}

	function apply() {
		session.applyCalibration(realLength);
	}

	/** 다이얼로그를 Esc나 닫기로 닫으면 축척 맞추기를 취소합니다. */
	const dialogOpen = {
		get open() {
			return pointCount === 2;
		},
		set open(value: boolean) {
			if (!value && session.calibration) session.cancelCalibration();
		}
	};
</script>

<section class="panel" aria-labelledby="underlay-heading">
	<h2 id="underlay-heading">평면도 이미지</h2>
	<!-- 파일 선택 입력란은 숨기고 버튼으로 엽니다. jpeg·png·webp만 받습니다. -->
	<input
		bind:this={fileInput}
		type="file"
		accept="image/jpeg,image/png,image/webp"
		hidden
		onchange={handleFile}
		data-testid="underlay-file"
	/>
	<!-- 오류와 진행 안내는 화면 전환 없이 바뀌므로 LiveMessage(role=status)로 스크린리더에 알립니다. -->
	<LiveMessage message={error} size="0.875rem" />
	<LiveMessage
		role="status"
		size="0.875rem"
		message={calibrating
			? `도면에서 길이를 아는 ${pointCount === 0 ? '첫 번째' : '두 번째'} 점을 눌러 주세요. Esc로 취소합니다.`
			: ''}
	/>

	<!-- 이미지가 있을 때만 축척·불투명도·위치 입력란과 축척 맞추기 버튼을 보입니다. -->
	{#if image}
		<div class="grid">
			<NumberField
				label="이미지 실제 가로"
				unit="cm"
				min={10}
				max={5000}
				value={width}
				oncommit={(value) => session.updateUnderlay({ cmPerPixel: value / image.pixelWidth })}
			/>
			<NumberField
				label="불투명도"
				unit="%"
				min={10}
				max={100}
				value={Math.round(image.opacity * 100)}
				oncommit={(value) => session.updateUnderlay({ opacity: value / 100 })}
			/>
			<NumberField
				label="이미지 X"
				unit="cm"
				min={-5000}
				max={5000}
				value={image.x}
				oncommit={(value) => session.updateUnderlay({ x: value })}
			/>
			<NumberField
				label="이미지 Y"
				unit="cm"
				min={-5000}
				max={5000}
				value={image.y}
				oncommit={(value) => session.updateUnderlay({ y: value })}
			/>
		</div>
		<div class="actions">
			{#if calibrating}
				<Button size="sm" onclick={() => session.cancelCalibration()}>취소</Button>
			{:else}
				<Button size="sm" onclick={() => session.startCalibration()}>두 점으로 축척 맞추기</Button>
			{/if}
			<Button size="sm" onclick={() => fileInput?.click()}>이미지 바꾸기</Button>
			<Button
				size="sm"
				variant="danger"
				aria-label="평면도 이미지 삭제"
				onclick={() => session.removeUnderlay()}
			>
				<Icon name="trash" size={16} /> 삭제
			</Button>
		</div>
	{:else}
		<p class="note">집 도면 사진을 깔고 그 위에 배치합니다. 이미지는 이 브라우저에만 저장됩니다.</p>
		<div class="actions">
			<Button size="sm" onclick={() => fileInput?.click()}>
				<Icon name="upload" size={16} /> 이미지 올리기
			</Button>
		</div>
	{/if}
</section>

<Dialog bind:open={dialogOpen.open} title="두 점 사이의 실제 길이">
	<NumberField
		label="실제 길이"
		unit="cm"
		min={1}
		max={5000}
		value={realLength}
		oncommit={(value) => (realLength = value)}
	/>
	{#snippet actions()}
		<Button onclick={() => session.cancelCalibration()}>취소</Button>
		<Button variant="primary" onclick={apply}>적용</Button>
	{/snippet}
</Dialog>

<style>
	.panel {
		display: grid;
		gap: 0.75rem;
		padding: 1rem;
		border-bottom: 1px solid var(--line);
	}

	h2 {
		font-family: var(--font-display);
		font-size: 1.125rem;
		letter-spacing: -0.02em;
	}

	.note {
		font-size: 0.875rem;
		color: var(--ink-2);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.625rem;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
</style>
