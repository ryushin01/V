<script lang="ts">
	// 서비스 이름·주소·기본 설명
	import { SITE } from '#shared/config';

	interface Props {
		// 문서 제목(<title>). 화면마다 달라야 합니다(접근성: 페이지마다 고유한 제목).
		title: string;
		// 검색·공유 미리보기 설명
		description?: string;
		// 운영 주소 기준 경로. canonical과 공유 미리보기 주소에 씁니다.
		path?: string;
		// 검색에 넣지 않을 화면(편집, 오류)입니다. canonical을 넣지 않습니다.
		noindex?: boolean;
	}

	let { title, description = SITE.description, path = '/', noindex = false }: Props = $props();

	// 운영 주소와 경로를 합친 절대 주소(예: https://v-ryushin01.pages.dev/shared)
	const url = $derived(new URL(path, SITE.url).href);
	// 공유 미리보기 그림의 절대 주소(바뀌지 않으므로 $derived가 아닌 일반 상수)
	const image = new URL(SITE.image.path, SITE.url).href;
</script>

<!-- 화면 제목과 검색·공유 미리보기(OG·트위터) 정보입니다. 화면에는 아무것도 그리지 않습니다. -->
<!-- <svelte:head> 안의 요소는 문서의 <head>에 들어갑니다. -->
<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	{#if noindex}
		<!-- 검색 엔진에 이 화면을 넣지 말라고 알립니다. -->
		<meta name="robots" content="noindex" />
	{:else}
		<!-- 같은 화면의 대표 주소를 알려 검색 결과가 나뉘지 않게 합니다. -->
		<link rel="canonical" href={url} />
	{/if}
	<!-- Open Graph: 메신저·SNS에 링크를 붙였을 때 보이는 카드 정보 -->
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={SITE.name} />
	<meta property="og:locale" content="ko_KR" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<meta property="og:image" content={image} />
	<meta property="og:image:width" content={String(SITE.image.width)} />
	<meta property="og:image:height" content={String(SITE.image.height)} />
	<meta property="og:image:alt" content={SITE.image.alt} />
	<!-- X(트위터)에서 큰 그림 카드로 보이게 합니다. -->
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>
