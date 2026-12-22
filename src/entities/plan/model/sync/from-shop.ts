// ─────────────────────────────────────────────────────────────────────────────
// 쇼핑몰(My-First-Gear) 제품을 V 카탈로그 항목으로 바꿉니다. 쇼핑몰 상품에는 크기·전력이 없는 것이 많아
// 카테고리별 기본 모양(BASES)을 바탕으로 추정하고, 추정한 값은 '추정'으로 표시합니다. 크기는 cm, 전력은 W입니다.
// ─────────────────────────────────────────────────────────────────────────────
import type { CatalogCategory, CatalogEntry, ItemKind, ItemLayer, WattsBasis } from '../types';
import type { ShopFeed, ShopFeedItem } from './feeds';

// 카테고리 하나의 기본 모양: 분류·종류·층·케이블·크기·전력.
interface ShopBase {
	category: CatalogCategory;
	kind: ItemKind;
	layer: ItemLayer;
	cable: number;
	requiresSupport?: boolean;
	width: number;
	depth: number;
	watts: number;
	wattsBasis?: WattsBasis;
}

/**
 * 쇼핑몰 카테고리별 기본 모양입니다. 쇼핑몰에는 놓는 자리와 소비 전력이 없는 상품이 많아서
 * 같은 종류의 흔한 크기로 추정하고, 추정한 값은 카탈로그에 '추정'으로 표시합니다.
 * 표에 없는 카테고리(CPU, 자동차 등)는 배치도에 놓을 물건이 아니어서 가져오지 않습니다.
 * 카테고리를 더하면 scripts/sync-shop-feed.mjs의 PLACEABLE에도 더합니다(스냅샷에 남길 카테고리).
 */
export const BASES: Readonly<Record<string, ShopBase>> = {
	// 아래 항목은 쇼핑몰 카테고리 이름(monitor, keyboard …)별 기본 모양입니다. wattsBasis 'estimate'는 전력을 추정했다는 표시입니다.
	monitor: {
		category: 'display',
		kind: 'monitor',
		layer: 'surface',
		cable: 150,
		requiresSupport: true,
		width: 61,
		depth: 23,
		watts: 60,
		wattsBasis: 'estimate'
	},
	keyboard: {
		category: 'input',
		kind: 'keyboard',
		layer: 'surface',
		cable: 0,
		requiresSupport: true,
		width: 36,
		depth: 14,
		watts: 0
	},
	mouse: {
		category: 'input',
		kind: 'mouse',
		layer: 'surface',
		cable: 0,
		requiresSupport: true,
		width: 6.5,
		depth: 12.5,
		watts: 0
	},
	chair: {
		category: 'furniture',
		kind: 'chair',
		layer: 'floor',
		cable: 0,
		width: 68,
		depth: 68,
		watts: 0
	},
	desk: {
		category: 'furniture',
		kind: 'desk',
		layer: 'floor',
		cable: 0,
		width: 160,
		depth: 80,
		watts: 0
	},
	'monitor-arm': {
		category: 'accessory',
		kind: 'arm',
		layer: 'mount',
		cable: 0,
		requiresSupport: true,
		width: 45,
		depth: 12,
		watts: 0
	},
	lighting: {
		category: 'accessory',
		kind: 'lamp',
		layer: 'surface',
		cable: 200,
		width: 20,
		depth: 20,
		watts: 10,
		wattsBasis: 'estimate'
	},
	speaker: {
		category: 'audio',
		kind: 'speaker',
		layer: 'surface',
		cable: 150,
		width: 15,
		depth: 22,
		watts: 30,
		wattsBasis: 'estimate'
	},
	microphone: {
		category: 'audio',
		kind: 'audio-device',
		layer: 'surface',
		cable: 0,
		requiresSupport: true,
		width: 12,
		depth: 12,
		watts: 0
	},
	headphone: {
		category: 'personal',
		kind: 'headphones',
		layer: 'surface',
		cable: 0,
		requiresSupport: true,
		width: 18,
		depth: 20,
		watts: 0
	},
	earphone: {
		category: 'personal',
		kind: 'earphones',
		layer: 'surface',
		cable: 0,
		requiresSupport: true,
		width: 6,
		depth: 4,
		watts: 0
	},
	dap: {
		category: 'personal',
		kind: 'audio-device',
		layer: 'surface',
		cable: 0,
		requiresSupport: true,
		width: 7,
		depth: 12,
		watts: 0
	},
	'amp-dac': {
		category: 'audio',
		kind: 'audio-device',
		layer: 'surface',
		cable: 150,
		requiresSupport: true,
		width: 20,
		depth: 20,
		watts: 15,
		wattsBasis: 'estimate'
	},
	instrument: {
		category: 'audio',
		kind: 'audio-device',
		layer: 'surface',
		cable: 150,
		requiresSupport: true,
		width: 130,
		depth: 35,
		watts: 30,
		wattsBasis: 'estimate'
	},
	console: {
		category: 'computing',
		kind: 'console',
		layer: 'surface',
		cable: 150,
		width: 30,
		depth: 20,
		watts: 200,
		wattsBasis: 'estimate'
	},
	laptop: {
		category: 'computing',
		kind: 'laptop',
		layer: 'surface',
		cable: 180,
		requiresSupport: true,
		width: 32,
		depth: 22,
		watts: 65,
		wattsBasis: 'estimate'
	},
	desktop: {
		category: 'computing',
		kind: 'pc',
		layer: 'surface',
		cable: 180,
		width: 20,
		depth: 40,
		watts: 300,
		wattsBasis: 'estimate'
	},
	case: {
		category: 'computing',
		kind: 'pc',
		layer: 'surface',
		cable: 180,
		width: 23,
		depth: 48,
		watts: 550,
		wattsBasis: 'estimate'
	},
	electronics: {
		category: 'accessory',
		kind: 'hub',
		layer: 'surface',
		cable: 150,
		requiresSupport: true,
		width: 15,
		depth: 10,
		watts: 10,
		wattsBasis: 'estimate'
	},
	furniture: {
		category: 'furniture',
		kind: 'shelf',
		layer: 'mat',
		cable: 0,
		requiresSupport: true,
		width: 90,
		depth: 24,
		watts: 0
	},
	'desk-accessory': {
		category: 'accessory',
		kind: 'decor',
		layer: 'surface',
		cable: 0,
		requiresSupport: true,
		width: 15,
		depth: 15,
		watts: 0
	}
};

/** 모니터 가로 길이 비율 (대각선 대비). 비율을 모르면 16:9로 봅니다. */
const ASPECT_WIDTH: Readonly<Record<string, number>> = {
	'16:9': 0.872,
	'21:9': 0.919,
	'32:9': 0.963
};

/**
 * 쇼핑몰 상품 이름 앞에 붙은 제조사 이름입니다. V는 제조사를 따로 보여 주므로 이름에서 뺍니다.
 * 표에 없는 제조사는 이름을 그대로 둡니다.
 */
const BRAND_WORDS: Readonly<Record<string, readonly string[]>> = {
	LG전자: ['LG'],
	Samsung: ['삼성'],
	Sony: ['소니'],
	'Astell&Kern': ['아스텔앤컨'],
	Moondrop: ['문드롭'],
	Sennheiser: ['젠하이저'],
	SteelSeries: ['스틸시리즈'],
	beyerdynamic: ['베이어다이나믹'],
	SIDIZ: ['시디즈'],
	Secretlab: ['시크릿랩'],
	DESKER: ['데스커'],
	Ergotron: ['에르고트론'],
	Nanoleaf: ['나노리프'],
	'Logitech G': ['로지텍'],
	Logitech: ['로지텍'],
	Razer: ['레이저'],
	NuPhy: ['누피'],
	Corsair: ['커세어'],
	Leopold: ['레오폴드'],
	Apple: ['애플'],
	Edifier: ['에디파이어'],
	Audioengine: ['오디오엔진'],
	Creative: ['크리에이티브'],
	Genelec: ['제네렉'],
	Elgato: ['엘가토'],
	Shure: ['슈어'],
	'Cooler Master': ['쿨러마스터'],
	COUGAR: ['쿠거'],
	Keycult: ['키컬트'],
	Geonworks: ['지온웍스'],
	Roland: ['롤랜드'],
	Yamaha: ['야마하'],
	Nord: ['노드']
};

// 소수 첫째 자리까지 반올림합니다.
const round = (value: number) => Math.round(value * 10) / 10;

/**
 * 표에서 자기 속성만 읽습니다. 피드 값이 'constructor'처럼 객체가 물려받은 이름이어도
 * 상속 값을 돌려주지 않아, 이상한 피드 한 줄이 카탈로그 전체를 멈추지 않습니다.
 */
function own<T>(table: Readonly<Record<string, T>>, key: string | undefined): T | undefined {
	return key !== undefined && Object.hasOwn(table, key) ? table[key] : undefined;
}

// 상품 이름 앞의 제조사 이름(영문·한글)을 떼고 모델 이름만 돌려줍니다.
function modelName(item: ShopFeedItem): string {
	// 브랜드 영문명과 한글 표기를 차례로 "이름 " 앞에서 찾습니다.
	for (const word of [item.brand, ...(own(BRAND_WORDS, item.brand) ?? [])]) {
		if (item.name.startsWith(`${word} `)) return item.name.slice(word.length + 1);
	}
	return item.name;
}

/** 카테고리 기본 모양에 상품 이름과 쇼핑몰 값을 맞춥니다. */
function shape(item: ShopFeedItem): ShopBase | undefined {
	// 카테고리에 맞는 기본 모양을 찾습니다. 없으면 배치도에 놓지 않는 카테고리라 가져오지 않습니다.
	const base = own(BASES, item.category);
	if (!base) return undefined;
	const name = item.name;
	// 카테고리마다 상품 이름·쇼핑몰 값으로 기본 모양을 다듬습니다.
	switch (item.category) {
		// 모니터: 대각선(인치)과 화면 비율로 가로 길이를 계산하고, 크기에 따라 전력을 45/70/120W로 정합니다.
		// 18인치 미만은 포터블·보조 모니터라 USB-C로 전원을 받고(약 10W) 받침이 얇습니다.
		case 'monitor': {
			const inch = item.diagonalInch;
			if (!inch) return base;
			if (inch < 18) {
				const width = round(
					inch * 2.54 * (own(ASPECT_WIDTH, item.aspect) ?? ASPECT_WIDTH['16:9']) + 1
				);
				return { ...base, width, depth: 12, cable: 100, watts: 10, wattsBasis: 'usb' };
			}
			const width = round(
				inch * 2.54 * (own(ASPECT_WIDTH, item.aspect) ?? ASPECT_WIDTH['16:9']) + 2
			);
			return { ...base, width, depth: 25, watts: inch >= 40 ? 120 : inch >= 30 ? 70 : 45 };
		}
		// 키보드: 배열 이름(풀배열·75%·60% 등)으로 크기를 고릅니다.
		case 'keyboard': {
			const layout = item.layout ?? '';
			if (/풀배열|풀사이즈|104|108|100%/.test(layout)) return { ...base, width: 44 };
			if (/75%|84키/.test(layout)) return { ...base, width: 32, depth: 13 };
			if (/60%|65%|HHKB|해피해킹/.test(layout)) return { ...base, width: 30, depth: 11 };
			return base;
		}
		// 책상: 모션·스탠딩 책상은 전동이라 전력과 케이블이 있습니다.
		case 'desk':
			return /모션|스탠딩|전동|DL6/.test(name)
				? { ...base, cable: 180, watts: 200, wattsBasis: 'estimate' }
				: base;
		// 조명: 스크린바는 모니터에 붙이는 조명으로, 플로어 조명은 바닥 물건으로 바꿉니다.
		case 'lighting':
			if (/스크린바|ScreenBar|라이트 바|Light Bar/i.test(name))
				return {
					category: 'accessory',
					kind: 'lightbar',
					layer: 'mount',
					cable: 0,
					requiresSupport: true,
					width: 45,
					depth: 9,
					watts: 0,
					wattsBasis: 'usb'
				};
			if (/플로어|Floor|장스탠드/i.test(name))
				return { ...base, layer: 'floor', width: 30, depth: 30, watts: 30 };
			return base;
		// 게임기: 스팀덱은 휴대 기기로 취급합니다.
		case 'console':
			return /스팀덱|Steam Deck/i.test(name)
				? {
						category: 'personal',
						kind: 'handheld',
						layer: 'surface',
						cable: 0,
						requiresSupport: true,
						width: 30,
						depth: 12,
						watts: 0
					}
				: base;
		// 나머지는 기본 모양 그대로.
		default:
			return base;
	}
}

/** V에 이미 있는 제품의 쇼핑몰 slug를 찾는 표: V 모델 id → 쇼핑몰 상품 */
function shopByModelId(feed: ShopFeed): Map<string, ShopFeedItem> {
	const map = new Map<string, ShopFeedItem>();
	for (const item of feed.items) {
		// 판매를 마친 상품은 판매가·링크를 달지 않습니다.
		if (item.discontinued) continue;
		// slug와 별칭 모두 같은 상품을 가리키도록 등록합니다.
		map.set(item.id, item);
		for (const alias of item.aliases ?? []) map.set(alias, item);
	}
	return map;
}

/** V 모델 가운데 쇼핑몰에서도 파는 것에 쇼핑몰 slug와 판매가를 답니다. */
export function withShop(models: readonly CatalogEntry[], feed: ShopFeed): CatalogEntry[] {
	// 이름이 같은 제품을 바로 찾도록 V 모델 id로 된 표를 만듭니다.
	const byModel = shopByModelId(feed);
	return models.map((entry) => {
		const item = byModel.get(entry.id);
		return item ? { ...entry, shop: { slug: item.id, price: item.price } } : entry;
	});
}

/**
 * 쇼핑몰 피드에서 V에 없는 제품만 카탈로그 항목으로 만듭니다.
 * slug나 별칭이 V 모델 id와 같으면 같은 제품으로 보고 건너뜁니다.
 */
export function shopEntries(feed: ShopFeed, models: readonly CatalogEntry[]): CatalogEntry[] {
	// known: 이미 카탈로그에 있는 id 모음. 같은 제품을 두 번 들이지 않으려고 씁니다.
	const known = new Set(models.map((entry) => entry.id));
	const entries: CatalogEntry[] = [];
	for (const item of feed.items) {
		// 이미 있는 제품(slug나 별칭이 같음)은 건너뜁니다.
		if (known.has(item.id) || item.aliases?.some((alias) => known.has(alias))) continue;
		// 기본 모양을 얻지 못하면(놓을 수 없는 카테고리) 건너뜁니다.
		const base = shape(item);
		if (!base) continue;
		// 기본 모양에서 크기·전력 근거를 떼어 내고, 쇼핑몰이 알려 준 치수가 있으면 그것을 씁니다.
		const { width: baseWidth, depth: baseDepth, wattsBasis, ...rest } = base;
		const width = item.widthCm ?? baseWidth;
		const depth = item.depthCm ?? baseDepth;
		// 가로·세로를 모두 쇼핑몰이 알려 줬을 때만 실측으로 보고, 아니면 추정 표시(dimsBasis)를 답니다.
		const measured = item.widthCm !== undefined && item.depthCm !== undefined;
		entries.push({
			...rest,
			id: item.id,
			name: modelName(item),
			brand: item.brand,
			width,
			depth,
			...(wattsBasis ? { wattsBasis } : {}),
			...(item.diagonalInch ? { diagonalInch: item.diagonalInch } : {}),
			...(measured ? {} : { dimsBasis: 'estimate' as const }),
			// 검색어에 "쇼핑몰"이 걸리도록 별칭을 답니다. 플레이스테이션 제품은 V 모델처럼 "플스"로도 찾힙니다.
			keywords: ['쇼핑몰', 'My-First-Gear', ...(/PlayStation/i.test(item.name) ? ['플스'] : [])],
			shop: {
				slug: item.id,
				price: item.price,
				imported: true,
				...(item.discontinued ? { discontinued: true } : {})
			}
		});
		// 같은 피드 안의 중복도 막습니다.
		known.add(item.id);
	}
	return entries;
}
