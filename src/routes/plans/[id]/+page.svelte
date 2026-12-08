<script lang="ts">
	import { page } from '$app/state';
	import { EditorPage } from '#pages/editor';
</script>

<!-- 주소의 id가 바뀌면 편집 화면을 새로 그려 이전 배치도의 상태가 남지 않게 합니다. -->
{#key page.params.id}
	<EditorPage id={page.params.id ?? ''} />
{/key}
