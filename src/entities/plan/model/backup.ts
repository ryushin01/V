// // 모든 배치도와 내 제품을 한 파일로 내보내고(백업) 다시 불러오는(복원) 계산입니다.
// // 파일은 믿을 수 없는 바깥 값이라 불러올 때 항목마다 검사합니다.
import { parseCustomEntries } from './custom';
import { CUSTOM_PRODUCT_LIMIT } from './custom-file';
import { finite, isRecord, parseJson } from './guards';
import { NOT_JSON, parsePlanData } from './serialize';
import type { CatalogEntry, PlanData } from './types';

/** 이 브라우저의 모든 배치도와 내 제품을 한 파일로 옮기는 형식입니다. */
const BACKUP_FORMAT = 'v-backup';
// // 형식 번호입니다. 형식이 바뀌면 올려서 옛 파일을 알아봅니다.
const BACKUP_VERSION = 1;
/** 백업 파일 하나에 담는(그리고 한 번에 가져오는) 배치도 수 */
export const BACKUP_PLAN_LIMIT = 500;
/**
 * 백업 파일 크기 한도. 평면도 이미지가 있는 배치도 수십 개를 담을 수 있고, 이보다 큰 파일은 읽기 전에
 * 거절합니다. 배치도 파일 하나만 고른 경우도 이 한도로 읽은 뒤 배치도 검사가 크기를 다시 봅니다.
 */
export const BACKUP_FILE_MAX_BYTES = 256 * 1024 * 1024;

/** 배치도와 내 제품을 백업 JSON 문자열로 만듭니다. 크기를 줄이려고 들여쓰기는 하지 않습니다. */
export function stringifyBackup(
	plans: readonly PlanData[],
	products: readonly CatalogEntry[]
): string {
	return JSON.stringify({
		format: BACKUP_FORMAT,
		version: BACKUP_VERSION,
		exportedAt: new Date().toISOString(),
		plans,
		products
	});
}

// // 글자를 UTF-8로 저장했을 때의 바이트 수입니다(한글은 글자당 3바이트라 length와 다릅니다).
const utf8Bytes = (text: string) => new TextEncoder().encode(text).length;

/**
 * 모든 배치도와 내 제품을, 각각 다시 가져올 수 있는(배치도 수·파일 크기 한도 안의) 백업 파일로 나눕니다.
 * 보통은 파일 하나이고, 평면도 이미지가 많아 한도를 넘으면 배치도를 빠짐없이 여러 파일에 나눠 담습니다.
 * 내 제품은 첫 파일에 담습니다.
 */
export function splitBackup(
	plans: readonly PlanData[],
	products: readonly CatalogEntry[],
	limits = { plans: BACKUP_PLAN_LIMIT, bytes: BACKUP_FILE_MAX_BYTES }
): string[] {
	// 여유: 머리글(형식·버전·시각)과 배열의 쉼표
	// // 머리글을 뺀 실제 내용만 세려고, 빈 백업의 크기를 기본값으로 깔아 둡니다.
	const overhead = utf8Bytes(stringifyBackup([], [])) + 64;
	// // files는 이미 가득 찬 파일들, current는 지금 채우는 파일입니다.
	const files: { plans: PlanData[]; bytes: number }[] = [];
	// // 첫 파일에는 내 제품이 들어가므로 그 크기를 먼저 셉니다.
	let current: { plans: PlanData[]; bytes: number } = {
		plans: [],
		bytes: overhead + utf8Bytes(JSON.stringify(products))
	};
	// // 배치도를 하나씩 넣어 보다가 개수나 크기 한도를 넘으면 새 파일로 넘어갑니다.
	for (const plan of plans) {
		// // +1은 배열 항목 사이의 쉼표입니다.
		const size = utf8Bytes(JSON.stringify(plan)) + 1;
		if (
			current.plans.length > 0 &&
			(current.plans.length >= limits.plans || current.bytes + size > limits.bytes)
		) {
			files.push(current);
			current = { plans: [], bytes: overhead };
		}
		current.plans.push(plan);
		current.bytes += size;
	}
	// // 마지막으로 채우던 파일도 목록에 넣습니다.
	files.push(current);
	// // 내 제품은 첫 파일에만 담고 나머지 파일은 빈 목록으로 둡니다.
	return files.map((file, index) => stringifyBackup(file.plans, index === 0 ? products : []));
}

/** 날짜로 보여 줄 수 있는 저장 시각인지 봅니다. 미래 시각은 지금으로 바꿉니다. */
// // 파일 속 저장 시각을 믿을 수 있는지 봅니다.
function importedTime(value: unknown): number {
	const now = Date.now();
	return finite(value) && value > 0 && value <= now ? value : now;
}

// // 불러오기 결과: 배치도 하나, 백업(여러 배치도+내 제품+건너뛴 수), 또는 오류입니다.
export type ImportResult =
	| { ok: true; kind: 'plan'; plan: PlanData }
	| {
			ok: true;
			kind: 'backup';
			plans: PlanData[];
			products: CatalogEntry[];
			/** 읽을 수 없어 건너뛴 배치도와 내 제품 수 */
			skipped: number;
	  }
	| { ok: false; error: string };

/**
 * "JSON 불러오기"로 고른 파일을 읽습니다. 백업 파일이면 배치도와 내 제품을 항목마다 검사하고(잘못된 항목은
 * 건너뛰고 수를 셈), 아니면 배치도 파일 하나로 검사합니다. 배치도는 모두 새 id를 받아 기존 배치도를 덮지 않고,
 * 마지막으로 고친 순서를 지키도록 저장 시각은 그대로 둡니다.
 */
export function parseImportFile(text: string): ImportResult {
	// // 1) JSON으로 읽을 수 있는지 봅니다.
	const json = parseJson(text);
	if (!json.ok) return { ok: false, error: NOT_JSON };
	const raw = json.value;
	// // 2) 백업 형식이 아니면 배치도 파일 하나로 보고 검사합니다.
	if (!isRecord(raw) || raw.format !== BACKUP_FORMAT) {
		const result = parsePlanData(raw);
		return result.ok ? { ok: true, kind: 'plan', plan: result.plan } : result;
	}
	// // 3) 백업이면 버전과 모양, 개수 한도를 차례로 확인합니다.
	if (raw.version !== BACKUP_VERSION) {
		return { ok: false, error: '이 버전에서 읽을 수 없는 백업 파일입니다.' };
	}
	if (!Array.isArray(raw.plans) || !Array.isArray(raw.products)) {
		return { ok: false, error: '백업 파일에 배치도나 내 제품 목록이 빠져 있습니다.' };
	}
	if (raw.plans.length > BACKUP_PLAN_LIMIT || raw.products.length > CUSTOM_PRODUCT_LIMIT) {
		return {
			ok: false,
			error: `배치도는 ${BACKUP_PLAN_LIMIT}개, 내 제품은 ${CUSTOM_PRODUCT_LIMIT}개까지 한 번에 가져올 수 있습니다.`
		};
	}
	// // 4) 배치도를 하나씩 검사해, 잘못된 것은 건너뛴 수에 더합니다.
	let skipped = 0;
	const plans: PlanData[] = [];
	for (const item of raw.plans) {
		const result = parsePlanData(item);
		if (!result.ok) {
			skipped += 1;
			continue;
		}
		// // 저장 시각은 그대로 두어 "마지막으로 고친 순서"를 지킵니다(미래 시각만 지금으로 바꿈).
		plans.push({ ...result.plan, updatedAt: importedTime(isRecord(item) && item.updatedAt) });
	}
	// 같은 id가 여러 번 있으면 마지막 것을 씁니다.
	// // 5) 내 제품도 같은 방식으로 검사합니다.
	const products = parseCustomEntries(raw.products);
	skipped += products.skipped;
	// // 가져올 것이 하나도 없으면 오류로 알립니다.
	if (plans.length === 0 && products.entries.length === 0) {
		return { ok: false, error: '백업 파일에 가져올 수 있는 배치도나 내 제품이 없습니다.' };
	}
	return { ok: true, kind: 'backup', plans, products: products.entries, skipped };
}
