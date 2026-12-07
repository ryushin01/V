// 평면도 이미지 파일을 검사하고 브라우저에 저장하기 좋은 크기로 줄입니다.
import type { Underlay } from '#entities/plan';

// 받는 형식과 한도: 파일 15MB, 긴 변 2000px.
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_EDGE_PX = 2000;

export type LoadedImage = Pick<Underlay, 'src' | 'pixelWidth' | 'pixelHeight'>;

/** 형식·크기가 맞는지 검사하고, 문제가 있으면 안내 문구를, 괜찮으면 null을 돌려줍니다. */
export function validateImageFile(file: Pick<File, 'type' | 'size'>): string | null {
	if (!ACCEPTED.includes(file.type)) return 'JPG, PNG, WebP 이미지만 올릴 수 있습니다.';
	if (file.size > MAX_FILE_BYTES) return '15MB 이하의 이미지를 올려 주세요.';
	return null;
}

/** 브라우저 저장 용량을 아끼기 위해 긴 변을 줄이고 JPEG로 바꿉니다. */
export async function loadImage(file: File): Promise<LoadedImage> {
	// 원본을 읽어 비율을 유지한 채 긴 변이 2000px를 넘지 않게 줄입니다(작은 이미지는 키우지 않음, 비율 최대 1).
	const bitmap = await createImageBitmap(file);
	const ratio = Math.min(1, MAX_EDGE_PX / Math.max(bitmap.width, bitmap.height));
	const pixelWidth = Math.round(bitmap.width * ratio);
	const pixelHeight = Math.round(bitmap.height * ratio);
	const canvas = document.createElement('canvas');
	canvas.width = pixelWidth;
	canvas.height = pixelHeight;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('이미지를 처리할 수 없습니다.');
	// 투명한 PNG가 JPEG에서 검게 되지 않도록 흰 배경을 먼저 깔고 그립니다.
	context.fillStyle = '#fff';
	context.fillRect(0, 0, pixelWidth, pixelHeight);
	context.drawImage(bitmap, 0, 0, pixelWidth, pixelHeight);
	// 이미지 메모리를 바로 돌려주고, 용량이 작은 JPEG(품질 0.82)로 저장합니다.
	bitmap.close();
	return { src: canvas.toDataURL('image/jpeg', 0.82), pixelWidth, pixelHeight };
}
