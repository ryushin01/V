<script lang="ts">
	// 화면에 바뀌는 안내를 보여 주고 화면 낭독기에도 읽어 주는 문단입니다.
	interface Props {
		// 보여 주고 읽어 줄 문구. 비어 있어도 영역은 남아 있어, 문구를 넣으면 화면 낭독기가 읽습니다.
		message: string;
		// alert: 바로 알려야 하는 오류(assertive), status: 결과·진행 안내(polite)
		role?: 'alert' | 'status';
		// error: 빨강 굵은 글자, note: 보조 글자색
		tone?: 'error' | 'note';
		// 글자 크기(CSS 길이). 기본은 둘러싼 글자 크기입니다.
		size?: string;
		// 문구가 있을 때 아래쪽 간격(CSS 길이)
		gap?: string;
		// 같은 내용이 화면에 이미 보일 때 화면 낭독기에만 읽힙니다.
		srOnly?: boolean;
		// 입력란의 aria-describedby로 연결할 때 쓰는 id
		id?: string;
	}

	let {
		message,
		role = 'alert',
		// 색을 따로 정하지 않으면 오류(alert)는 빨강, 안내(status)는 보조색입니다.
		tone = role === 'alert' ? 'error' : 'note',
		size,
		gap,
		srOnly = false,
		id
	}: Props = $props();
</script>

<!-- 상태 메시지는 영역을 처음부터 두고 내용만 바꿔야 고르게 읽힙니다. 비어 있으면 화면 흐름에서 빠집니다. -->
<!-- style:속성={값}은 값이 undefined면 그 스타일을 아예 넣지 않습니다. --live-gap은 CSS 변수입니다. -->
<p
	{id}
	{role}
	class={['live', tone, srOnly && 'sr-only']}
	style:font-size={size}
	style:--live-gap={gap}
>
	{message}
</p>

<style>
	/* 기본 바깥 여백을 없앱니다. */
	.live {
		margin: 0;
	}

	/* 문구가 있을 때만 아래 간격을 둡니다. */
	.live:not(:empty) {
		margin-block-end: var(--live-gap, 0);
	}

	/* 비어 있을 때는 그리드·플렉스 간격을 만들지 않도록 흐름에서 빼되, 보조기술 트리에는 남깁니다. */
	.live:empty {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	/* 오류 문구: 진한 빨강, 조금 굵게 */
	.error {
		font-weight: 500;
		color: var(--accent-deep);
	}

	/* 안내 문구: 보조 글자색 */
	.note {
		color: var(--ink-2);
	}
</style>
