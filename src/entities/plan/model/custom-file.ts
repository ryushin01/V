// // 내 제품(직접 등록한 제품)을 파일로 내보내고 불러오는 계산입니다. 파일은 믿을 수 없는 바깥 값이라 꼼꼼히 검사합니다.
import { parseCustomEntries } from './custom';
import { isRecord, parseJson } from './guards';
import { PLAN_LIMITS } from './room';
import type { CatalogEntry } from './types';

/** 내 제품만 담은 파일의 형식 이름입니다. 배치도 파일과 구분합니다. */
const CUSTOM_FILE_FORMAT = 'v-custom-products';
// // 파일 형식 번호입니다. 형식이 바뀌면 올려서 옛 파일과 구분합니다.
const CUSTOM_FILE_VERSION = 1;
/**
 * 한 브라우저에 둘 수 있는 내 제품 수이자 한 파일의 한도입니다. 저장할 때 이 수를 넘지 않게 막아,
 * 내보낸 파일은 언제나 다시 가져올 수 있습니다. 배치도 한 장의 항목 한도와 같습니다.
 */
export const CUSTOM_PRODUCT_LIMIT = PLAN_LIMITS.items;

// // 파일 읽기 결과: 성공하면 제품·건너뛴 수·출처를, 실패하면 오류 문구를 돌려줍니다.
export type CustomFileResult =
	| { ok: true; entries: CatalogEntry[]; skipped: number; source: 'products' | 'plan' }
	| { ok: false; error: string };

/** 내 제품 목록을 다른 기기로 옮길 JSON 문자열로 만듭니다. */
export function stringifyCustomProducts(entries: readonly CatalogEntry[]): string {
	// // 들여쓰기 2칸으로 보기 좋게 만들고, 내보낸 시각을 함께 적습니다.
	return JSON.stringify(
		{
			format: CUSTOM_FILE_FORMAT,
			version: CUSTOM_FILE_VERSION,
			exportedAt: new Date().toISOString(),
			products: entries
		},
		null,
		2
	);
}

/**
 * 내 제품 파일을 읽습니다. 배치도 파일을 넣으면 그 배치도에 담긴 내 제품 정의를 꺼냅니다.
 * 잘못된 항목은 건너뛰고 수를 알려 주며, 같은 id가 여러 번 있으면 마지막 것을 씁니다.
 */
export function parseCustomProductsFile(text: string): CustomFileResult {
	// // 먼저 JSON으로 읽을 수 있는지 봅니다.
	const json = parseJson(text);
	if (!json.ok) return { ok: false, error: 'JSON 파일이 아닙니다.' };
	const raw = json.value;
	if (!isRecord(raw)) return { ok: false, error: '내 제품 파일이 아닙니다.' };

	// // list는 제품 후보 배열이고, source는 그것이 어디서 왔는지(제품 파일 / 배치도 파일)입니다.
	let list: unknown;
	let source: 'products' | 'plan';
	// // 내 제품 전용 파일이면 버전을 확인하고 products를 꺼냅니다.
	if (raw.format === CUSTOM_FILE_FORMAT) {
		if (raw.version !== CUSTOM_FILE_VERSION) {
			return { ok: false, error: '이 버전에서 읽을 수 없는 내 제품 파일입니다.' };
		}
		list = raw.products;
		source = 'products';
		// // 배치도 파일이면 그 안에 들어 있는 내 제품 정의(customEntries)를 꺼냅니다.
	} else if (Array.isArray(raw.items) && isRecord(raw.room)) {
		list = raw.customEntries ?? [];
		source = 'plan';
	} else {
		return { ok: false, error: '내 제품 파일이나 배치도 파일이 아닙니다.' };
	}
	// // 모양이 배열이 아니거나 한도를 넘으면 받지 않습니다.
	if (!Array.isArray(list)) return { ok: false, error: '제품 목록을 읽을 수 없습니다.' };
	if (list.length > CUSTOM_PRODUCT_LIMIT) {
		return { ok: false, error: `한 파일에 ${CUSTOM_PRODUCT_LIMIT}개까지 가져올 수 있습니다.` };
	}

	// 파일의 같은 id는 마지막 것만 남깁니다.
	// // 항목마다 검사하고, 잘못된 항목은 건너뛴 수로 셉니다.
	const { entries, skipped } = parseCustomEntries(list);
	// // 쓸 수 있는 제품이 하나도 없으면 출처에 맞는 안내 문구로 알립니다.
	if (entries.length === 0) {
		return {
			ok: false,
			error:
				source === 'plan'
					? '이 배치도에는 직접 등록한 제품이 없습니다.'
					: '가져올 수 있는 제품이 없습니다.'
		};
	}
	return { ok: true, entries, skipped, source };
}
