<script lang="ts">
	// 아무 물건도 선택하지 않았을 때 오른쪽에 보이는 "방" 설정입니다. 방 크기, 모서리 잘라내기(ㄱ자·ㄴ자·T자), 문·창문을 다룹니다.
	import { Button, Icon, NumberField, Select } from '#shared/ui';
	import {
		CORNER_LABELS,
		CORNERS,
		cutoutLimits,
		oneOf,
		ROOM_LIMITS,
		WALL_LABELS,
		WALLS,
		wallRange,
		type Opening
	} from '#entities/plan';
	import type { EditorSession } from '../model/session.svelte';

	let { session }: { session: EditorSession } = $props();

	// 문·창문 종류의 한국어 이름입니다.
	const kindLabel = (opening: Opening) => (opening.kind === 'door' ? '문' : '창문');
</script>

<section class="panel" aria-labelledby="room-heading">
	<h2 id="room-heading">방</h2>
	<!-- 방 가로·세로: 값을 확정할 때 세션에 반영하고, 허용 범위(최소~최대)는 ROOM_LIMITS를 따릅니다. -->
	<div class="grid">
		<NumberField
			label="가로"
			unit="cm"
			min={ROOM_LIMITS.min}
			max={ROOM_LIMITS.max}
			value={session.room.width}
			oncommit={(value) => session.setRoomSize('width', value)}
		/>
		<NumberField
			label="세로"
			unit="cm"
			min={ROOM_LIMITS.min}
			max={ROOM_LIMITS.max}
			value={session.room.depth}
			oncommit={(value) => session.setRoomSize('depth', value)}
		/>
	</div>

	<!-- 모서리 잘라내기: 이미 잘라 낸 모서리마다 위치·크기를 고치는 묶음(fieldset)을 둡니다. -->
	<h3>모서리 잘라내기</h3>
	<p class="empty">ㄱ자, ㄴ자, T자처럼 모서리가 빠진 방을 만듭니다.</p>
	{#if session.room.cutouts?.length}
		<ul>
			{#each session.room.cutouts as cutout (cutout.id)}
				<!-- 다른 모서리와 겹치지 않고 통로가 남는 허용 범위(limits)와 접근성 이름(name)을 만듭니다. -->
				{const limits = $derived(cutoutLimits(session.room, cutout.corner))}
				{const name = $derived(`${CORNER_LABELS[cutout.corner]} 모서리`)}
				<li>
					<fieldset>
						<legend>{name}</legend>
						<div class="grid">
							<Select
								label="위치"
								id={`corner-${cutout.id}`}
								value={cutout.corner}
								onchange={(event) => {
									const corner = event.currentTarget.value;
									// 선택 값이 정해진 모서리 이름일 때만 반영합니다(타입을 안전하게 좁힘).
									if (oneOf(CORNERS, corner)) session.updateCutout(cutout.id, { corner });
								}}
							>
								<option value={cutout.corner}>{CORNER_LABELS[cutout.corner]}</option>
								{#each session.freeCorners as corner (corner)}
									<option value={corner}>{CORNER_LABELS[corner]}</option>
								{/each}
							</Select>
							<NumberField
								label="잘라 낸 가로"
								unit="cm"
								min={limits.min}
								max={limits.maxWidth}
								value={cutout.width}
								oncommit={(value) => session.updateCutout(cutout.id, { width: value })}
							/>
							<NumberField
								label="잘라 낸 세로"
								unit="cm"
								min={limits.min}
								max={limits.maxDepth}
								value={cutout.depth}
								oncommit={(value) => session.updateCutout(cutout.id, { depth: value })}
							/>
						</div>
						<Button
							size="sm"
							variant="danger"
							aria-label={`${name} 되돌리기`}
							onclick={() => session.removeCutout(cutout.id)}
						>
							<Icon name="trash" size={16} /> 되돌리기
						</Button>
					</fieldset>
				</li>
			{/each}
		</ul>
	{/if}
	<div class="actions">
		<Button
			size="sm"
			disabled={session.freeCorners.length === 0}
			onclick={() => session.addCutout()}
		>
			<Icon name="plus" size={16} /> 모서리 잘라내기
		</Button>
	</div>

	<!-- 문·창문: 벽·위치·폭을 고칩니다. 번호를 붙여(문 1, 창문 2) 스크린리더가 구분하게 합니다. -->
	<h3>문과 창문</h3>
	{#if session.room.openings.length === 0}
		<p class="empty">아직 없습니다. 문을 추가하면 통로와 여닫는 공간을 점검합니다.</p>
	{/if}
	<ul>
		{#each session.room.openings as opening, index (opening.id)}
			{const name = $derived(`${kindLabel(opening)} ${index + 1}`)}
			<li>
				<fieldset>
					<legend>{name}</legend>
					<div class="grid">
						<Select
							label="벽"
							id={`wall-${opening.id}`}
							value={opening.wall}
							onchange={(event) => {
								const wall = event.currentTarget.value;
								if (oneOf(WALLS, wall)) session.updateOpening(opening.id, { wall });
							}}
						>
							{#each WALLS as wall (wall)}
								<option value={wall}>{WALL_LABELS[wall]}</option>
							{/each}
						</Select>
						{#if opening.kind === 'door'}
							<Select
								label="경첩"
								id={`hinge-${opening.id}`}
								value={opening.hinge}
								onchange={(event) =>
									session.updateOpening(opening.id, {
										hinge: event.currentTarget.value === 'end' ? 'end' : 'start'
									})}
							>
								<option value="start">시작 쪽</option>
								<option value="end">끝 쪽</option>
							</Select>
						{/if}
						<NumberField
							label="벽 시작점에서"
							unit="cm"
							min={wallRange(session.room, opening.wall).start}
							max={wallRange(session.room, opening.wall).end - opening.width}
							value={opening.offset}
							oncommit={(value) => session.updateOpening(opening.id, { offset: value })}
						/>
						<NumberField
							label="폭"
							unit="cm"
							min={30}
							max={wallRange(session.room, opening.wall).end -
								wallRange(session.room, opening.wall).start}
							value={opening.width}
							oncommit={(value) => session.updateOpening(opening.id, { width: value })}
						/>
					</div>
					<Button
						size="sm"
						variant="danger"
						aria-label={`${name} 삭제`}
						onclick={() => session.removeOpening(opening.id)}
					>
						<Icon name="trash" size={16} /> 삭제
					</Button>
				</fieldset>
			</li>
		{/each}
	</ul>
	<div class="actions">
		<Button size="sm" disabled={!session.canAddOpening} onclick={() => session.addOpening('door')}>
			<Icon name="plus" size={16} /> 문
		</Button>
		<Button
			size="sm"
			disabled={!session.canAddOpening}
			onclick={() => session.addOpening('window')}
		>
			<Icon name="plus" size={16} /> 창문
		</Button>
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

	h3 {
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	.empty {
		font-size: 0.875rem;
		color: var(--ink-2);
	}

	ul {
		display: grid;
		gap: 0.75rem;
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

	legend {
		padding: 0 0.25rem;
		font-size: 0.8125rem;
		font-weight: 500;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.625rem;
		width: 100%;
	}

	.actions {
		display: flex;
		gap: 0.375rem;
	}
</style>
