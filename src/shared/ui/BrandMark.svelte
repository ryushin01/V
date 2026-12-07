<script lang="ts">
	// V 로고(블랙레터 V)입니다. 이름은 감싼 링크의 aria-label이 제공하므로 그림은 장식입니다.
	// 크기(px)만 받고 기본은 32px입니다.
	let { size = 32 }: { size?: number } = $props();
</script>

<!-- alt=""는 "장식 그림이라 읽지 않음"이라는 뜻입니다. width·height를 적어 그림을 받기 전에도 자리를 잡습니다. -->
<img
	class="brand-mark"
	src="/brand/logo.png"
	alt=""
	width={size}
	height={size}
	data-testid="brand-mark"
/>

<style>
	/* img는 기본이 inline이라 아래에 글자 기준선 틈이 생기므로 block으로 바꿉니다. */
	.brand-mark {
		display: block;
	}

	/* 운영체제가 어두운 모드이고 사용자가 밝은 테마를 고르지 않았으면 검은 로고를 흰색으로 뒤집습니다. */
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .brand-mark {
			filter: invert(1);
		}
	}

	/* 사용자가 어두운 테마를 직접 골랐을 때도 뒤집습니다. */
	:global(:root[data-theme='dark']) .brand-mark {
		filter: invert(1);
	}
</style>
