// ─────────────────────────────────────────────────────────────────────────────
// 화면 가장자리의 cm 눈금자(룰러)에 그릴 눈금 위치를 계산합니다. 그리기는 shared/ui/Ruler.svelte가 합니다.
// ─────────────────────────────────────────────────────────────────────────────

/** 눈금 계산 결과입니다. 위치는 모두 화면 px입니다. */
export interface RulerTicks {
	// 큰 눈금(숫자가 붙는 눈금) 사이의 cm
	majorCm: number;
	// 잔눈금 사이의 cm
	minorCm: number;
	// 잔눈금의 화면 위치들
	minor: number[];
	// 큰 눈금 사이 가운데 눈금의 화면 위치들
	mid: number[];
	// 큰 눈금의 화면 위치와 그 자리의 cm 값
	major: { position: number; value: number }[];
}

// 큰 눈금 간격 후보(cm). 사람이 읽기 쉬운 1·2·5 계열만 씁니다.
const NICE_MAJOR_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
// 큰 눈금 사이가 화면에서 이 픽셀보다 좁으면 숫자가 겹치므로 더 큰 간격을 고릅니다.
const MIN_MAJOR_PX = 48;
// 잔눈금 사이가 이 픽셀보다 좁으면 선이 뭉개지므로 잔눈금을 줄입니다.
const MIN_MINOR_PX = 6;

/**
 * 확대 배율(scale, 1cm당 px)에 맞는 눈금 간격을 고릅니다.
 * 숫자는 언제나 1·2·5 계열의 깔끔한 값이어야 하므로 실제 픽셀 간격은 배율에 따라 조금 달라집니다.
 */
export function chooseRulerStep(scale: number): { majorCm: number; minorCm: number } {
	// 화면에서 48px 이상이 되는 가장 작은 후보를 큰 눈금 간격으로 씁니다. 없으면 가장 큰 후보를 씁니다.
	const majorCm =
		NICE_MAJOR_STEPS.find((step) => step * scale >= MIN_MAJOR_PX) ??
		NICE_MAJOR_STEPS[NICE_MAJOR_STEPS.length - 1];
	// 큰 눈금 하나를 10·5·2칸 중 잔눈금이 6px 이상 되는 가장 잘게 나눕니다. 다 안 되면 나누지 않습니다(1).
	const division = [10, 5, 2].find((count) => (majorCm / count) * scale >= MIN_MINOR_PX) ?? 1;
	return { majorCm, minorCm: majorCm / division };
}

/**
 * 화면 길이 `length`(px) 안에 보이는 눈금을 계산합니다. `offset`은 0cm가 놓인 화면 위치입니다.
 * `fixedStep`을 주면 배율과 상관없이 그 간격을 씁니다(첫 화면 장식 룰러).
 */
export function computeRulerTicks(
	length: number,
	scale: number,
	offset: number,
	fixedStep?: { majorCm: number; minorCm: number }
): RulerTicks {
	// 정해 준 간격이 있으면 그것을, 없으면 배율로 고른 간격을 씁니다.
	const { majorCm, minorCm } = fixedStep ?? chooseRulerStep(scale);
	// 큰 눈금 하나에 잔눈금이 몇 칸 들어가는지
	const perMajor = Math.round(majorCm / minorCm);
	// 결과를 담을 빈 그릇
	const ticks: RulerTicks = { majorCm, minorCm, minor: [], mid: [], major: [] };
	// 화면 크기를 아직 모르면(0) 빈 결과를 돌려줍니다.
	if (length <= 0 || scale <= 0) return ticks;

	// 화면 왼쪽 끝(0px)과 오른쪽 끝(length px)에 해당하는 잔눈금 번호의 범위입니다.
	const firstIndex = Math.ceil(-offset / scale / minorCm);
	const lastIndex = Math.floor((length - offset) / scale / minorCm);
	// 큰 눈금 칸 수가 짝수면 정가운데에 중간 눈금을 둡니다(홀수면 가운데가 없으므로 0).
	const midStep = perMajor % 2 === 0 ? perMajor / 2 : 0;

	for (let index = firstIndex; index <= lastIndex; index += 1) {
		// 이 눈금의 화면 위치(px)
		const position = offset + index * minorCm * scale;
		// 큰 눈금 안에서 몇 번째 칸인지(음수 번호도 0~perMajor-1로 맞춤)
		const inMajor = ((index % perMajor) + perMajor) % perMajor;
		if (inMajor === 0) {
			// 큰 눈금입니다. "+ 0"은 -0을 0으로 바꿔 화면에 "-0"이 나오지 않게 합니다.
			ticks.major.push({ position, value: Math.round(index * minorCm) + 0 });
		} else if (midStep !== 0 && inMajor === midStep) {
			// 큰 눈금 사이의 가운데 눈금입니다.
			ticks.mid.push(position);
		} else {
			// 나머지는 잔눈금입니다.
			ticks.minor.push(position);
		}
	}
	return ticks;
}
