<script lang="ts">
	// 선택한 물건의 속성 입력 영역입니다. 이름·위치·회전·가격과 규격(크기·전력 등)을 고치고, 쇼핑몰 정보를 보여 줍니다.
	import { Button, Icon, NumberField } from '#shared/ui';
	import {
		getCatalogEntry,
		shopProductUrl,
		SPEC_LIMITS,
		WATTS_BASIS_LABELS,
		type SpecKey
	} from '#entities/plan';
	import type { PlacedItem } from '../model/placed-item.svelte';
	import type { EditorSession } from '../model/session.svelte';

	let { session, item }: { session: EditorSession; item: PlacedItem } = $props();

	// 벽에 붙는 물건(콘센트 등)은 회전을 입력받지 않습니다.
	const isWall = $derived(item.entry.layer === 'wall');
	// 고칠 수 있는 규격 입력란의 목록(키·이름·단위).
	const SPEC_FIELDS: { key: SpecKey; label: string; unit: string }[] = [
		{ key: 'width', label: '가로', unit: 'cm' },
		{ key: 'depth', label: '세로', unit: 'cm' },
		{ key: 'diagonalInch', label: '화면 크기', unit: '인치' },
		{ key: 'watts', label: '소비 전력', unit: 'W' },
		{ key: 'cable', label: '케이블 길이', unit: 'cm' },
		{ key: 'ports', label: '콘센트 구', unit: '구' }
	];
	// 카탈로그 기본 항목(사용자 규격을 반영하기 전).
	const base = $derived(getCatalogEntry(item.catalogId));
	// 소비 전력 값의 출처 문구: 직접 입력 > 제조사 표기 근거 > 카탈로그 기본값.
	const wattsHint = $derived(
		item.specs.watts !== undefined
			? '직접 입력한 값'
			: base.wattsBasis
				? WATTS_BASIS_LABELS[base.wattsBasis]
				: '카탈로그 기본값'
	);
	// 이 물건에 해당하는 규격만 보여 줍니다(예: 의자에는 전력 입력란이 없음).
	const specFields = $derived(
		SPEC_FIELDS.filter(({ key }) => {
			// 0을 입력해도 입력란이 사라지지 않도록 카탈로그 기준으로 판단합니다.
			const value = getCatalogEntry(item.catalogId)[key];
			return value !== undefined && (key === 'width' || key === 'depth' || value > 0);
		})
	);
</script>

<!-- 쇼핑몰 정보: 판매를 마친 제품은 안내만, 파는 제품은 판매가와 쇼핑몰 링크(새 창)를 보여 줍니다. -->
<section class="panel" aria-labelledby="item-heading">
	<h2 id="item-heading">선택한 물건</h2>
	{#if base.brand}<p class="brand measure">{base.brand} · {base.name}</p>{/if}
	{#if base.shop?.discontinued}
		<p class="shop">쇼핑몰 판매를 마친 제품입니다.</p>
	{:else if base.shop}
		<p class="shop">
			쇼핑몰 판매가 {base.shop.price.toLocaleString('ko-KR')}원 ·
			<!-- 다른 사이트(쇼핑몰) 주소라 앱 경로를 만드는 resolve()를 쓰지 않습니다. -->
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<a href={shopProductUrl(base.shop.slug)} target="_blank" rel="noopener noreferrer"
				>My-First-Gear에서 보기<span class="sr-only"> (새 창)</span></a
			>
		</p>
	{/if}

	<!-- 이름 입력란: 비우면 카탈로그 이름을 씁니다(placeholder로 보여 줌). -->
	<div class="field">
		<label for="item-name">이름</label>
		<input
			id="item-name"
			type="text"
			maxlength="40"
			autocomplete="off"
			placeholder={item.entry.name}
			value={item.label}
			oninput={(event) => session.setLabel(item.id, event.currentTarget.value)}
		/>
	</div>

	<!-- 위치·회전·가격: 값을 확정할 때(oncommit) 세션에 반영해 되돌리기 기록이 입력 한 글자마다 쌓이지 않게 합니다. -->
	<div class="grid">
		<NumberField
			label="X"
			unit="cm"
			min={0}
			max={session.room.width}
			value={item.x}
			oncommit={(value) => session.setPosition(item.id, 'x', value)}
		/>
		<NumberField
			label="Y"
			unit="cm"
			min={0}
			max={session.room.depth}
			value={item.y}
			oncommit={(value) => session.setPosition(item.id, 'y', value)}
		/>
		{#if !isWall}
			<NumberField
				label="회전"
				unit="°"
				min={0}
				max={359}
				value={item.rotation}
				oncommit={(value) => session.setRotation(item.id, value)}
			/>
		{/if}
		<NumberField
			label="가격"
			unit="원"
			min={0}
			max={100000000}
			step={1000}
			value={item.price}
			oncommit={(value) => session.setPrice(item.id, value)}
		/>
	</div>

	<!-- 규격 묶음(fieldset+legend)으로 스크린리더가 한 그룹으로 읽게 합니다. -->
	<fieldset>
		<legend>규격</legend>
		<div class="grid">
			{#each specFields as field (field.key)}
				<NumberField
					label={field.label}
					hint={field.key === 'watts'
						? wattsHint
						: (field.key === 'width' || field.key === 'depth') &&
							  base.dimsBasis === 'estimate' &&
							  item.specs[field.key] === undefined
							? '추정 치수입니다. 실제 제품을 확인해 주세요.'
							: undefined}
					unit={field.unit}
					min={SPEC_LIMITS[field.key].min}
					max={SPEC_LIMITS[field.key].max}
					value={item.entry[field.key] ?? 0}
					oncommit={(value) => session.setSpec(item.id, field.key, value)}
				/>
			{/each}
		</div>
		{#if Object.keys(item.specs).length > 0}
			<Button size="sm" onclick={() => session.resetSpecs(item.id)}>기본 규격으로</Button>
		{/if}
	</fieldset>

	<div class="actions">
		{#if !isWall}
			<Button size="sm" onclick={() => session.rotate(item.id, -15)}
				><Icon name="rotateLeft" size={16} /> 왼쪽 15°</Button
			>
			<Button size="sm" onclick={() => session.rotate(item.id, 15)}
				><Icon name="rotateRight" size={16} /> 오른쪽 15°</Button
			>
		{/if}
		<Button size="sm" disabled={!session.canAddItem} onclick={() => session.duplicateItem(item.id)}
			><Icon name="copy" size={16} /> 복제</Button
		>
		<Button size="sm" variant="danger" onclick={() => session.removeItem(item.id)}
			><Icon name="trash" size={16} /> 삭제</Button
		>
	</div>
</section>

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

	.field {
		display: grid;
		gap: 0.25rem;
	}

	label {
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	input {
		min-height: 2.5rem;
		padding: 0 0.625rem;
		border: 1px solid var(--control);
		border-radius: var(--radius-field);
		font-size: 0.875rem;
		color: var(--ink);
		background: var(--paper);
	}

	.brand {
		color: var(--ink-2);
	}

	.shop {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	.shop a {
		display: inline-block;
		min-height: 1.5rem;
		line-height: 1.5rem;
		color: var(--ink);
	}

	fieldset {
		display: grid;
		justify-items: start;
		gap: 0.625rem;
		min-width: 0;
		margin: 0;
		padding: 0.75rem;
		border: 1px solid var(--line);
		border-radius: var(--radius-field);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.625rem;
	}

	fieldset .grid {
		width: 100%;
	}

	legend {
		padding: 0 0.25rem;
		font-size: 0.8125rem;
		font-weight: 500;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
</style>
