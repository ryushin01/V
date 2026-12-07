// ─────────────────────────────────────────────────────────────────────────────
// 배치도 파일(JSON)을 읽고 쓰는 계산입니다. 파일은 믿을 수 없는 바깥 값이라 항목마다 모양·범위를 검사하고,
// 통과한 값으로 새 객체를 만들어 돌려줍니다(잘못된 필드가 섞여 들어오지 못하게 함). id는 늘 새로 만듭니다.
// ─────────────────────────────────────────────────────────────────────────────
import { createId } from '#shared/lib/id';
import { findCatalogEntry, SPEC_KEYS, SPEC_LIMITS } from './catalog';
import { parseCustomEntry } from './custom';
import { finite, isRecord, oneOf, parseAll, parseJson } from './guards';
import { CORNERS, cutoutLimits, PLAN_LIMITS, ROOM_LIMITS, WALLS, wallRange } from './room';
import type { Cutout, Underlay, ItemData, ItemSpecs, Opening, PlanData, RoomData } from './types';

// 읽기 결과: 성공하면 배치도를, 실패하면 사용자에게 보여 줄 오류 문구를 돌려줍니다.
export type ParseResult = { ok: true; plan: PlanData } | { ok: false; error: string };

/**
 * 배치도·내 제품 파일을 읽을 때의 크기 한도입니다. 평면도 이미지(최대 800만 글자)와 물건 500개를 담아도
 * 넉넉하고, 이보다 큰 파일은 읽기 전에 거절해 탭이 멈추지 않게 합니다.
 */
export const PLAN_FILE_MAX_BYTES = 16 * 1024 * 1024;

/** 배치도 파일·백업 파일이 JSON이 아닐 때 보여 줄 문구입니다. */
export const NOT_JSON = 'JSON 형식이 아닙니다. V에서 내보낸 파일을 골라 주세요.';

// 물건 좌표의 절댓값 한도(cm)입니다. 터무니없이 먼 값은 거절합니다.
const COORDINATE_LIMIT = 10000;

// 잘라 낸 모서리 목록을 검사합니다. 잘못되면 null, 항목이 없으면 빈 목록을 돌려줍니다.
function parseCutouts(raw: unknown, width: number, depth: number): Cutout[] | null {
	// 필드가 없으면 잘라 낸 곳이 없는 것으로 봅니다(직사각형 방).
	if (raw === undefined) return [];
	// 배열이 아니거나 모서리 수(4)보다 많으면 거절합니다.
	if (!Array.isArray(raw) || raw.length > CORNERS.length) return null;
	// 항목을 하나씩 검사해 통과한 것만 쌓습니다.
	const cutouts: Cutout[] = [];
	for (const entry of raw) {
		if (!isRecord(entry) || !oneOf(CORNERS, entry.corner)) return null;
		const { corner } = entry;
		// 같은 모서리를 두 번 자를 수는 없습니다.
		if (cutouts.some((cutout) => cutout.corner === corner)) return null;
		if (!finite(entry.width) || !finite(entry.depth)) return null;
		// 이미 쌓인 다른 모서리와 겹치거나 통로가 안 남는 크기는 거절합니다.
		const limits = cutoutLimits({ width, depth, cutouts }, corner);
		if (
			entry.width < limits.min ||
			entry.depth < limits.min ||
			entry.width > limits.maxWidth ||
			entry.depth > limits.maxDepth
		) {
			return null;
		}
		// id는 파일 값을 믿지 않고 새로 만듭니다.
		cutouts.push({ id: createId(), corner, width: entry.width, depth: entry.depth });
	}
	return cutouts;
}

// 평면도 이미지는 jpeg·png·webp의 base64 data URL만 받습니다(다른 주소를 못 끼워 넣게 함).
const UNDERLAY_SRC = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
// 이미지 글자 수 한도(약 800만 글자)입니다.
const MAX_UNDERLAY_CHARS = 8_000_000;

// 평면도 이미지를 검사합니다. 없으면 undefined, 잘못되면 null입니다.
function parseUnderlay(raw: unknown): Underlay | undefined | null {
	if (raw === undefined) return undefined;
	if (!isRecord(raw)) return null;
	const { src, pixelWidth, pixelHeight, x, y, cmPerPixel, opacity } = raw;
	if (typeof src !== 'string' || src.length > MAX_UNDERLAY_CHARS || !UNDERLAY_SRC.test(src)) {
		return null;
	}
	if (!finite(x) || !finite(y) || !finite(opacity) || opacity < 0 || opacity > 1) return null;
	// 0보다 큰 유한한 숫자인지 봅니다.
	const positive = (value: unknown): value is number => finite(value) && value > 0;
	if (!positive(pixelWidth) || !positive(pixelHeight) || !positive(cmPerPixel)) return null;
	return { src, pixelWidth, pixelHeight, x, y, cmPerPixel, opacity };
}

// 문·창문 하나를 검사합니다. 벽 구간 밖으로 나가면 거절합니다.
function parseOpening(
	raw: unknown,
	room: Pick<RoomData, 'width' | 'depth' | 'cutouts'>
): Opening | null {
	if (!isRecord(raw)) return null;
	const { kind, wall, offset, width, hinge } = raw;
	// 종류는 문이나 창문뿐이고, 벽 이름과 숫자 값을 확인합니다.
	if (kind !== 'door' && kind !== 'window') return null;
	if (!oneOf(WALLS, wall) || !finite(offset) || !finite(width)) return null;
	// 잘라 낸 모서리를 뺀 벽 구간 안에 들어와야 합니다.
	const range = wallRange(room, wall);
	if (width <= 0 || offset < range.start || offset + width > range.end) return null;
	return {
		id: createId(),
		kind,
		wall,
		offset,
		width,
		// 경첩 값이 'end'가 아니면 모두 'start'로 봅니다.
		hinge: hinge === 'end' ? 'end' : 'start'
	};
}

// 사용자 규격(너비·깊이·전력 등)을 검사합니다. 항목마다 허용 범위 안이어야 합니다.
function parseSpecs(raw: unknown): ItemSpecs | undefined | null {
	if (raw === undefined) return undefined;
	if (!isRecord(raw)) return null;
	const specs: ItemSpecs = {};
	// 정해진 규격 키만 읽어 다른 키는 버립니다.
	for (const key of SPEC_KEYS) {
		const value = raw[key];
		if (value === undefined) continue;
		if (!finite(value) || value < SPEC_LIMITS[key].min || value > SPEC_LIMITS[key].max) return null;
		specs[key] = value;
	}
	// 읽은 규격이 하나도 없으면 필드를 아예 두지 않습니다.
	return Object.keys(specs).length > 0 ? specs : undefined;
}

// 물건 하나를 검사합니다.
function parseItem(raw: unknown, customIds: ReadonlySet<string>): ItemData | null {
	if (!isRecord(raw) || typeof raw.catalogId !== 'string') return null;
	// 이 브라우저에 등록된 내 제품이라도 파일에 정의가 없으면 다른 곳에서 열 수 없으므로 거절합니다.
	const known = findCatalogEntry(raw.catalogId);
	if (!customIds.has(raw.catalogId) && (!known || known.custom)) return null;
	// 위치·회전은 유한한 숫자여야 하고, 좌표 한도를 넘으면 거절합니다.
	const { x, y, rotation, price, label } = raw;
	if (!finite(x) || !finite(y) || !finite(rotation)) return null;
	if (Math.abs(x) > COORDINATE_LIMIT || Math.abs(y) > COORDINATE_LIMIT) return null;
	// 규격이 있는데 잘못됐으면(null) 물건 전체를 거절합니다.
	const specs = parseSpecs(raw.specs);
	if (specs === null) return null;
	return {
		id: createId(),
		catalogId: raw.catalogId,
		x,
		y,
		rotation,
		// 가격이 올바르지 않으면 0원, 이름은 40자까지만 씁니다.
		price: finite(price) && price >= 0 ? price : 0,
		label: typeof label === 'string' ? label.slice(0, 40) : '',
		...(specs ? { specs } : {})
	};
}

/** 사용자가 고른 파일은 믿지 않고 항목마다 검사합니다. 불러올 때 id는 새로 만듭니다. */
export function parsePlan(text: string): ParseResult {
	const json = parseJson(text);
	return json.ok ? parsePlanData(json.value) : { ok: false, error: NOT_JSON };
}

/** JSON으로 읽은 배치도 값을 검사합니다. 백업 파일 안의 배치도도 같은 검사를 거칩니다. */
export function parsePlanData(raw: unknown): ParseResult {
	if (!isRecord(raw) || raw.version !== 1 || !isRecord(raw.room)) {
		return { ok: false, error: 'V 배치도 파일이 아닙니다. 버전 1 파일만 불러올 수 있습니다.' };
	}
	// 방 크기와 목록 필드부터 확인합니다.
	const { width, depth, openings } = raw.room;
	// 방 한 변은 최소~최대 범위 안의 숫자여야 합니다.
	const validSize = (value: unknown): value is number =>
		finite(value) && value >= ROOM_LIMITS.min && value <= ROOM_LIMITS.max;
	if (!validSize(width) || !validSize(depth)) {
		return {
			ok: false,
			error: `방 크기는 ${ROOM_LIMITS.min}~${ROOM_LIMITS.max}cm여야 합니다.`
		};
	}
	// 목록이 배열인지, 개수가 한도 안인지 봅니다(너무 많으면 탭이 느려지므로 거절).
	if (!Array.isArray(openings) || !Array.isArray(raw.items)) {
		return { ok: false, error: '문·창문이나 물건 목록이 빠져 있습니다.' };
	}
	if (openings.length > PLAN_LIMITS.openings || raw.items.length > PLAN_LIMITS.items) {
		return {
			ok: false,
			error: `문·창문은 ${PLAN_LIMITS.openings}개, 물건은 ${PLAN_LIMITS.items}개까지 불러올 수 있습니다.`
		};
	}
	// 잘라 낸 모서리 → 평면도 이미지 → 문·창문 순서로 검사합니다.
	const cutouts = parseCutouts(raw.room.cutouts, width, depth);
	if (!cutouts) {
		return { ok: false, error: '잘라 낸 모서리의 크기나 위치가 올바르지 않습니다.' };
	}
	const underlay = parseUnderlay(raw.underlay);
	if (underlay === null) {
		return { ok: false, error: '평면도 이미지 정보가 올바르지 않습니다.' };
	}
	const parsedOpenings = parseAll(openings, (opening) =>
		parseOpening(opening, { width, depth, cutouts })
	);
	if (!parsedOpenings) {
		return { ok: false, error: '문이나 창문의 위치가 벽을 벗어났습니다.' };
	}
	const rawCustom = raw.customEntries ?? [];
	// 서로 다른 내 제품은 배치 항목 수를 넘을 수 없으므로 같은 한도를 씁니다.
	if (!Array.isArray(rawCustom) || rawCustom.length > PLAN_LIMITS.items) {
		return { ok: false, error: '직접 등록한 제품 정보가 올바르지 않습니다.' };
	}
	const customEntries = parseAll(rawCustom, parseCustomEntry);
	if (!customEntries) {
		return { ok: false, error: '직접 등록한 제품 정보가 올바르지 않습니다.' };
	}
	// 이 파일에 정의가 들어 있는 내 제품의 id 모음입니다. 물건 검사에서 "알 수 있는 제품"으로 칩니다.
	const customIds = new Set(customEntries.map((entry) => entry.id));
	// 물건을 모두 검사합니다. 하나라도 잘못되면 파일 전체를 거절합니다.
	const items = parseAll(raw.items, (item) => parseItem(item, customIds));
	if (!items) {
		return { ok: false, error: '알 수 없는 물건이나 잘못된 좌표가 들어 있습니다.' };
	}
	return {
		ok: true,
		plan: {
			version: 1,
			id: createId(),
			name:
				// 이름이 비었거나 문자열이 아니면 기본 이름을 쓰고, 60자까지만 씁니다.
				typeof raw.name === 'string' && raw.name.trim()
					? raw.name.trim().slice(0, 60)
					: '불러온 배치도',
			// 불러온 시각을 저장 시각으로 씁니다.
			updatedAt: Date.now(),
			room: {
				width,
				depth,
				openings: parsedOpenings,
				// 값이 있는 선택 필드만 넣습니다(빈 필드를 남기지 않음).
				...(cutouts.length > 0 ? { cutouts } : {})
			},
			...(underlay ? { underlay } : {}),
			...(customEntries.length > 0 ? { customEntries } : {}),
			items
		}
	};
}

/** 배치도를 보기 좋게(들여쓰기 2칸) JSON 문자열로 만듭니다. */
export function stringifyPlan(plan: PlanData): string {
	return JSON.stringify(plan, null, 2);
}
