<script lang="ts">
	// 숫자 입력란 하나(레이블·단위·설명·오류 포함)입니다. 방 크기, 물건 위치처럼 cm 값을 받을 때 씁니다.
	interface Props {
		// 입력란 위에 보이는 이름
		label: string;
		// 지금 저장된 값(부모가 가진 값)
		value: number;
		// 받을 수 있는 가장 작은 값
		min: number;
		// 받을 수 있는 가장 큰 값
		max: number;
		// 위아래 방향키 한 번에 바뀌는 양
		step?: number;
		// 오른쪽 안에 붙는 단위(cm, W …)
		unit?: string;
		// 입력란 id. 다른 요소가 가리킬 때 씁니다.
		id?: string;
		// 입력란 아래에 늘 보이는 설명
		hint?: string;
		// 올바른 값을 확정했을 때 부르는 함수(입력란을 떠나거나 Enter, 방향키)
		oncommit: (value: number) => void;
	}

	// 컴포넌트마다 겹치지 않는 기본 id
	const uid = $props.id();
	let { label, value, min, max, step = 1, unit = '', id = uid, hint, oncommit }: Props = $props();

	// 입력 중인 글자입니다. $derived지만 직접 덮어쓸 수 있어(Svelte 5.25+), 바깥 값이 바뀌면 다시 계산되고
	// 입력하는 동안에는 사용자가 친 글자를 유지합니다. 소수 둘째 자리까지 반올림해 보여 줍니다.
	let draft = $derived(String(Math.round(value * 100) / 100));
	// 확정하려다 실패한 이유. 비어 있으면 오류 없음입니다.
	let error = $state('');

	/** 입력 글자를 숫자로 바꿉니다. 쉼표 소수(29,4)도 받습니다. 비어 있으면 NaN입니다. */
	function parseDraft(text: string): number {
		// 앞뒤 공백을 빼고 첫 쉼표를 마침표로 바꿉니다.
		const trimmed = text.trim().replace(',', '.');
		// Number('')는 0이 되므로, 빈 칸은 따로 NaN(숫자 아님)으로 돌려줍니다.
		return trimmed === '' ? Number.NaN : Number(trimmed);
	}

	// 입력 중인 글자를 숫자로 바꾼 값
	const parsedDraft = $derived(parseDraft(draft));
	// 그 숫자가 범위 안의 올바른 수인지
	const draftInRange = $derived(
		Number.isFinite(parsedDraft) && parsedDraft >= min && parsedDraft <= max
	);
	/**
	 * 확정 전이라도 숫자가 아니거나 범위를 벗어난 값은 오류 상태로 알립니다. 지우는 중인 빈 칸은
	 * 잘못된 값이 아니라 오류로 보지 않고, 빈 칸으로 확정하면 오류 문구와 함께 알립니다.
	 */
	const invalid = $derived(error !== '' || (draft.trim() !== '' && !draftInRange));

	/** type="number"는 '29.'처럼 입력 중인 소수를 비워 버려 글자 입력으로 받고, 위아래 방향키로 증감합니다. */
	function stepWithArrows(event: KeyboardEvent) {
		// 위·아래 방향키가 아니면 브라우저 기본 동작에 맡깁니다.
		if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
		// 지금 글자가 숫자가 아니면 늘리고 줄일 기준이 없습니다.
		const current = parseDraft(draft);
		if (!Number.isFinite(current)) return;
		// 커서가 줄 처음·끝으로 가는 기본 동작을 막습니다.
		event.preventDefault();
		// 한 단계 올리거나 내리고, 범위 밖으로 나가지 않게 자릅니다.
		const next = Math.min(max, Math.max(min, current + (event.key === 'ArrowUp' ? step : -step)));
		// 소수 오차(0.1 + 0.2 = 0.30000000000000004)를 둘째 자리 반올림으로 정리합니다.
		draft = String(Math.round(next * 100) / 100);
		// 방향키는 바로 확정합니다.
		commit();
	}

	/** 입력값을 검사해 올바르면 부모에 알리고, 아니면 오류 문구를 띄웁니다. */
	function commit() {
		const parsed = parseDraft(draft);
		// 빈 칸이거나 숫자가 아니면 오류입니다.
		if (draft.trim() === '' || !Number.isFinite(parsed)) {
			error = '숫자를 입력해 주세요.';
			return;
		}
		// 범위를 벗어나면 받을 수 있는 범위를 알려 줍니다.
		if (parsed < min || parsed > max) {
			error = `${min}~${max}${unit} 사이로 입력해 주세요.`;
			return;
		}
		// 올바르면 오류를 지우고 부모에 값을 넘깁니다.
		error = '';
		oncommit(parsed);
	}
</script>

<div class="field">
	<!-- for와 id로 레이블을 입력란에 연결합니다(레이블을 눌러도 입력란에 초점이 감). -->
	<label for={id}>{label}</label>
	<div class="control">
		<!--
			type="text" + role="spinbutton": 소수 입력이 자연스럽고, 화면 낭독기에는 숫자 조절 칸으로 알립니다.
			aria-valuemin·max·now로 범위와 지금 값을 알리고, 올바르지 않으면 aria-invalid를 붙입니다.
			aria-describedby로 설명과 오류 문구를 입력란에 연결해 초점이 오면 함께 읽힙니다.
		-->
		<input
			{id}
			type="text"
			role="spinbutton"
			aria-valuemin={min}
			aria-valuemax={max}
			aria-valuenow={draftInRange ? parsedDraft : undefined}
			inputmode="decimal"
			autocomplete="off"
			spellcheck="false"
			value={draft}
			oninput={(event) => (draft = event.currentTarget.value)}
			onchange={commit}
			onkeydown={stepWithArrows}
			aria-invalid={invalid ? 'true' : undefined}
			aria-errormessage={error ? `${id}-error` : undefined}
			aria-describedby={[hint ? `${id}-hint` : '', error ? `${id}-error` : '']
				.filter(Boolean)
				.join(' ') || undefined}
		/>
		<!-- 단위는 레이블에 이미 담긴 정보라 화면 낭독기에서 뺍니다. -->
		{#if unit}<span class="unit" aria-hidden="true">{unit}</span>{/if}
	</div>
	{#if hint}<p id={`${id}-hint`} class="hint">{hint}</p>{/if}
	{#if error}<p id={`${id}-error`} class="error">{error}</p>{/if}
</div>

<style>
	/* 레이블·입력란·설명을 세로로 쌓습니다. */
	.field {
		display: grid;

		/* 옆 칸에 설명이 붙어 줄이 높아져도 입력란은 위에 붙여 같은 높이에 둡니다. */
		align-content: start;
		gap: 0.25rem;

		/* 그리드 안에서 내용 때문에 넘치지 않게 최소 너비를 0으로 둡니다. */
		min-width: 0;
	}

	/* 레이블: 작은 보조색 글자 */
	label {
		font-size: 0.8125rem;
		color: var(--ink-2);
	}

	/* 단위를 입력란 안 오른쪽에 겹쳐 놓을 기준 상자입니다. */
	.control {
		position: relative;
	}

	input {
		width: 100%;

		/* 누르기 쉬운 높이 40px */
		min-height: 2.5rem;

		/* 오른쪽은 단위 글자 자리를 비워 둡니다. */
		padding: 0 2.25rem 0 0.625rem;
		border: 1px solid var(--control);
		border-radius: var(--radius-field);

		/* 숫자는 고정폭 글꼴과 같은 폭 숫자로 써서 자릿수가 바뀌어도 흔들리지 않게 합니다. */
		font-family: var(--font-mono);
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
		background: var(--paper);
	}

	/* 잘못된 값이면 테두리를 빨강으로 바꿉니다. */
	input[aria-invalid='true'] {
		border-color: var(--accent-deep);
	}

	/* 단위 글자를 입력란 오른쪽 가운데에 겹칩니다. */
	.unit {
		position: absolute;
		top: 50%;
		right: 0.625rem;
		transform: translateY(-50%);
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--steel);

		/* 단위를 눌러도 입력란이 눌리도록 포인터를 통과시킵니다. */
		pointer-events: none;
	}

	/* 설명 문구 */
	.hint {
		margin: 0;
		font-size: 0.75rem;
		color: var(--ink-2);
	}

	/* 오류 문구 */
	.error {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--accent-deep);
	}
</style>
