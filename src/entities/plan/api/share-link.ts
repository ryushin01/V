// ─────────────────────────────────────────────────────────────────────────────
// 공유 링크: 배치도를 서버에 올리지 않고 주소의 # 뒤(해시)에 압축해 담습니다.
// 해시는 브라우저가 서버로 보내지 않으므로, 링크를 받은 사람 브라우저에서만 풀립니다.
// 흐름: 배치도 → JSON 글자 → deflate 압축 → base64url 글자 → 주소 해시
// ─────────────────────────────────────────────────────────────────────────────
import { registerCustomEntries } from '../model/catalog';
import { parsePlan, stringifyPlan, type ParseResult } from '../model/serialize';
import type { PlanData } from '../model/types';

/** 압축을 푼 결과의 상한입니다. 지나치게 부풀린 링크(압축 폭탄)를 막습니다. */
const MAX_DECODED_BYTES = 512 * 1024;
// 링크 글자 길이 상한. 이보다 길면 풀어 보지도 않고 거절합니다.
const MAX_TOKEN_LENGTH = 100_000;
// 어떤 이유로든 풀지 못했을 때 보여 줄 공통 실패 결과
const INVALID: ParseResult = { ok: false, error: '링크가 손상되었거나 V 공유 링크가 아닙니다.' };

/** 바이트를 URL에 안전한 글자(base64url)로 바꿉니다. +, /, = 는 주소에서 문제가 되어 바꾸거나 뺍니다. */
function toBase64Url(bytes: Uint8Array): string {
	// 바이트마다 글자 하나로 바꿔 이어 붙인 뒤 btoa로 base64 인코딩합니다.
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** base64url 글자를 바이트로 되돌립니다. toBase64Url의 반대입니다. */
function fromBase64Url(token: string): Uint8Array<ArrayBuffer> {
	// 바꿨던 글자를 원래대로 돌린 뒤 atob로 디코딩합니다.
	const binary = atob(token.replace(/-/g, '+').replace(/_/g, '/'));
	// 글자 하나하나의 번호(0~255)가 곧 바이트입니다.
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

/** 스트림을 읽어 모으되, 크기가 한도를 넘으면 읽기를 멈추고 null을 돌려줍니다. */
async function readLimited(stream: ReadableStream<Uint8Array>): Promise<Uint8Array | null> {
	const reader = stream.getReader();
	// 받은 조각들과 지금까지의 총 크기
	const chunks: Uint8Array[] = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.length;
		// 한도를 넘으면 더 받지 않고 스트림을 취소합니다.
		if (total > MAX_DECODED_BYTES) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	// 조각들을 하나의 배열로 이어 붙입니다.
	const merged = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		merged.set(chunk, offset);
		offset += chunk.length;
	}
	return merged;
}

/** 바이트를 압축·압축해제 스트림(transform)에 통과시킵니다. */
function pipe(
	bytes: Uint8Array<ArrayBuffer>,
	transform: ReadableWritablePair<Uint8Array, BufferSource>
) {
	// Response로 감싸면 바이트를 읽기 스트림(body)으로 쉽게 바꿀 수 있습니다.
	return (new Response(bytes).body as ReadableStream<Uint8Array<ArrayBuffer>>).pipeThrough(
		transform as ReadableWritablePair<Uint8Array, Uint8Array>
	);
}

/** 배치도를 공유 링크용 글자로 만듭니다. 금액·평면도 이미지는 링크에 넣지 않습니다. 해시는 서버로 전송되지 않습니다. */
export async function encodePlan(plan: PlanData): Promise<string> {
	const shared: PlanData = {
		...plan,
		// 평면도 이미지는 수 MB라 링크에 담지 않습니다.
		underlay: undefined,
		// 금액은 개인 정보라 0으로 지웁니다.
		items: plan.items.map((item) => ({ ...item, price: 0 }))
	};
	// JSON 글자를 UTF-8 바이트로
	const text = new TextEncoder().encode(stringifyPlan(shared));
	// CompressionStream은 브라우저에 들어 있는 압축기입니다(별도 라이브러리 없음).
	const compressed = await readLimited(pipe(text, new CompressionStream('deflate-raw')));
	if (!compressed) throw new Error('배치도가 너무 큽니다.');
	return toBase64Url(compressed);
}

/** 공유 링크 글자를 배치도로 풉니다. 어떤 단계에서 틀려도 던지지 않고 실패 결과를 돌려줍니다. */
export async function decodePlan(token: string): Promise<ParseResult> {
	if (!token || token.length > MAX_TOKEN_LENGTH) return INVALID;
	try {
		// base64url → 바이트 → 압축 해제(크기 제한 포함)
		const decoded = await readLimited(
			pipe(fromBase64Url(token), new DecompressionStream('deflate-raw'))
		);
		if (!decoded) return INVALID;
		// 바이트 → 글자 → 항목마다 검사하는 parsePlan(믿을 수 없는 값이므로)
		const result = parsePlan(new TextDecoder().decode(decoded));
		// 링크에 담긴 직접 등록 제품 정의를 화면이 쓸 수 있게 등록합니다.
		if (result.ok) registerCustomEntries(result.plan.customEntries);
		return result;
	} catch {
		return INVALID;
	}
}

/** 주소 해시(`#` 포함·제외)에서 배치도를 읽습니다. 공유 보기는 해시가 바뀔 때마다 이 함수로 다시 읽습니다. */
export function decodeShareHash(hash: string): Promise<ParseResult> {
	return decodePlan(hash.startsWith('#') ? hash.slice(1) : hash);
}
