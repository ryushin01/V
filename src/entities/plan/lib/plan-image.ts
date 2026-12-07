// 배치도를 그림(PNG) 파일로 저장하는 계산입니다. 서버가 없으므로 브라우저 안에서
// SVG 미리보기 → 이미지 → 캔버스 → PNG 순서로 만듭니다.
// mount·unmount는 화면 밖에 컴포넌트를 잠깐 그렸다가 지우는 데, tick은 그림이 반영되길 기다리는 데 씁니다.
import { mount, tick, unmount } from 'svelte';
import type { PlanData } from '../model/types';
import PlanPreview from '../ui/PlanPreview.svelte';

/**
 * SVG를 그림(img)으로 그리면 문서의 CSS(클래스, CSS 변수)가 풀리지 않으므로, 화면에 그린 미리보기에서
 * 계산된 값을 요소마다 style 속성으로 옮깁니다. 글꼴은 그림 안에서 웹 글꼴을 받지 못해 운영체제 글꼴로 그립니다.
 */
// 그림으로 옮길 때 요소마다 복사해야 하는 CSS 속성 목록입니다(색·선·글꼴·정렬 등).
const STYLE_PROPERTIES = [
	'display',
	'visibility',
	'opacity',
	'fill',
	'fill-opacity',
	'stroke',
	'stroke-opacity',
	'stroke-width',
	'stroke-dasharray',
	'stroke-linecap',
	'stroke-linejoin',
	'vector-effect',
	'paint-order',
	'font-family',
	'font-size',
	'font-weight',
	'text-anchor',
	'dominant-baseline'
] as const;

/** source(화면의 요소)의 계산된 스타일을 target(복제본)의 style 속성으로 옮기고, 자식에게도 되풀이합니다. */
export function inlineStyles(source: Element, target: Element): void {
	// 브라우저가 최종 계산한 스타일 값입니다(CSS 변수와 클래스가 풀린 상태).
	const computed = getComputedStyle(source);
	// 목록의 속성마다 "이름:값" 문자열을 만들고, 값이 없는 것은 빼서 세미콜론으로 잇습니다.
	const style = STYLE_PROPERTIES.map((name) => {
		const value = computed.getPropertyValue(name);
		return value ? `${name}:${value}` : '';
	})
		.filter(Boolean)
		.join(';');
	if (style) target.setAttribute('style', style);
	// 스타일을 옮겼으니 풀 수 없는 클래스는 지웁니다.
	target.removeAttribute('class');
	// 자식 요소끼리 같은 순서로 짝지어 같은 일을 합니다.
	for (let index = 0; index < source.children.length; index += 1) {
		const child = target.children[index];
		if (child) inlineStyles(source.children[index], child);
	}
}

/**
 * 방 둘레 여백(cm). X-ray는 방 바깥(화면 기준 약 32px)까지 치수를 그리므로 1cm에 2px에서 잘리지 않게
 * 20cm를 둡니다.
 */
export const imageMargin = (xray: boolean) => (xray ? 20 : 8);

/** 그림의 크기입니다. 1cm에 4px(2배 해상도)로 그리되, 긴 변이 4096px을 넘지 않게 줄입니다. */
export function planImageSize(
	plan: Pick<PlanData, 'room'>,
	margin = 8
): {
	width: number;
	height: number;
	/** 화면에 그릴 때(1배)의 1cm당 픽셀 */
	pixelsPerCm: number;
	/** 그림 해상도 배율 */
	density: number;
} {
	// 긴 변의 최대 픽셀 수입니다. 너무 큰 캔버스는 브라우저가 못 만들기 때문입니다.
	const MAX_EDGE = 4096;
	// 화면 기준(1배)에서 1cm는 2px입니다.
	const pixelsPerCm = 2;
	const width = (plan.room.width + margin * 2) * pixelsPerCm;
	const height = (plan.room.depth + margin * 2) * pixelsPerCm;
	// 해상도 배율: 보통 2배로 그리되, 큰 방은 긴 변이 한도를 넘지 않도록 줄입니다.
	const density = Math.min(2, MAX_EDGE / Math.max(width, height));
	return { width, height, pixelsPerCm, density };
}

// 다음 화면 갱신(프레임)까지 기다리는 약속(Promise)입니다.
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * 배치도를 지금 테마·X-ray 색 그대로 PNG로 만듭니다. 금액은 그림에 없습니다(미리보기에 그리지 않음).
 * 화면 밖에 미리보기를 잠깐 그려 계산된 스타일을 옮기고, 캔버스로 그림 파일을 만듭니다.
 */
export async function renderPlanImage(
	plan: PlanData,
	options: { xray: boolean; background: string }
): Promise<Blob> {
	const margin = imageMargin(options.xray);
	const { width, height, density } = planImageSize(plan, margin);
	// 화면 밖(왼쪽 -100000px)에 숨겨 둔 상자를 만들어 미리보기를 그릴 자리로 씁니다.
	const host = document.createElement('div');
	host.setAttribute('aria-hidden', 'true');
	host.style.cssText = `position:fixed;left:-100000px;top:0;width:${width}px;height:${height}px;pointer-events:none;`;
	document.body.append(host);
	// 미리보기 컴포넌트(PlanPreview)를 그 상자 안에 그립니다.
	const preview = mount(PlanPreview, {
		target: host,
		props: { plan, xray: options.xray, names: true, margin }
	});
	// 임시 이미지 주소입니다. 끝나면 꼭 해제해야 해서 바깥에 둡니다.
	let url = '';
	try {
		// 크기에 맞춘 배율(글자 크기, X-ray 치수)이 반영되도록 두 번 그린 뒤 읽습니다.
		await tick();
		await nextFrame();
		await nextFrame();
		// 그려진 SVG를 찾아 복제하고, 스타일을 옮기고, 크기를 지정합니다.
		const source = host.querySelector('svg');
		if (!source) throw new Error('미리보기를 그리지 못했습니다.');
		const svg = source.cloneNode(true) as SVGSVGElement;
		inlineStyles(source, svg);
		svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
		svg.setAttribute('width', String(width));
		svg.setAttribute('height', String(height));
		// 배경색 사각형을 맨 뒤에 깔아, 투명 대신 지금 테마의 배경색으로 저장합니다.
		const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
		background.setAttribute('x', String(-margin));
		background.setAttribute('y', String(-margin));
		background.setAttribute('width', String(plan.room.width + margin * 2));
		background.setAttribute('height', String(plan.room.depth + margin * 2));
		background.setAttribute('fill', options.background);
		svg.prepend(background);

		// SVG 글자를 임시 주소로 만들어 이미지로 읽습니다.
		url = URL.createObjectURL(
			new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
		);
		const image = new Image();
		image.src = url;
		await image.decode();
		// 캔버스에 이미지를 그린 뒤 PNG 파일(Blob)로 뽑습니다.
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(width * density);
		canvas.height = Math.round(height * density);
		const context = canvas.getContext('2d');
		if (!context) throw new Error('그림을 그릴 수 없습니다.');
		context.drawImage(image, 0, 0, canvas.width, canvas.height);
		return await new Promise<Blob>((resolve, reject) =>
			canvas.toBlob(
				(blob) => (blob ? resolve(blob) : reject(new Error('그림 파일을 만들지 못했습니다.'))),
				'image/png'
			)
		);
		// 성공하든 실패하든 임시 주소·미리보기·숨긴 상자를 정리합니다.
	} finally {
		if (url) URL.revokeObjectURL(url);
		unmount(preview);
		host.remove();
	}
}
