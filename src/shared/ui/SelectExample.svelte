<script lang="ts">
	// 스토리와 테스트에서 쓰는 예시입니다. 옵션은 snippet으로 넘기므로 실제 사용처와 같은 모양으로 둡니다.
	import Select from './Select.svelte';

	// value는 부모와 양방향으로 묶을 수 있고 기본값은 'east'입니다. onchange는 바뀔 때 알림용입니다.
	let { value = $bindable('east'), onchange }: { value?: string; onchange?: () => void } = $props();
</script>

<!-- 벽 고르기 예시: Select 안에 <option>을 그대로 넣습니다. -->
<Select label="벽" bind:value {onchange}>
	<option value="north">위쪽 벽</option>
	<option value="east">오른쪽 벽</option>
	<option value="south">아래쪽 벽</option>
</Select>
<!-- 테스트가 지금 고른 값을 읽을 수 있게 보여 줍니다. -->
<p data-testid="value">{value}</p>
