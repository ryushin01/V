export {
	CustomProductLimitError,
	deleteCustomProduct,
	deletePlan,
	getPlan,
	listCustomProducts,
	listPlans,
	restoreBackup,
	saveCustomProduct,
	saveCustomProducts,
	savePlan
} from './api/plans-db';
export {
	createCustomEntry,
	CUSTOM_KINDS,
	DEFAULT_SCREEN_INCH,
	KIND_PRESETS,
	toCustomInput,
	type CustomProductInput
} from './model/custom';
export {
	CUSTOM_PRODUCT_LIMIT,
	parseCustomProductsFile,
	stringifyCustomProducts,
	type CustomFileResult
} from './model/custom-file';
export { analyzePlan, CHAIR_CLEARANCE_CM, viewingRange } from './model/analysis';
export {
	CATALOG,
	LISTED_CATALOG,
	SHOP_ENTRIES,
	CATEGORY_KEYS,
	CATEGORY_LABELS,
	getCatalogEntry,
	LAYER_ORDER,
	matchesCatalogQuery,
	registerCustomEntries,
	resolveEntry,
	SPEC_KEYS,
	SPEC_LIMITS,
	unregisterCustomEntry,
	WATTS_BASIS_LABELS
} from './model/catalog';
export { decodePlan, decodeShareHash, encodePlan } from './api/share-link';
export {
	BACKUP_FILE_MAX_BYTES,
	BACKUP_PLAN_LIMIT,
	parseImportFile,
	splitBackup,
	stringifyBackup,
	type ImportResult
} from './model/backup';
export { onPlanChange, type PlanChange } from './api/plan-sync';
export { copyPlan, createEmptyPlan, createSamplePlan } from './model/factory';
export { findFreeSpot, halfExtents } from './model/placement';
export {
	CORNER_LABELS,
	CORNERS,
	cutoutLimits,
	isOutsideRoom,
	openingGeometry,
	PLAN_LIMITS,
	ROOM_LIMITS,
	roomOutline,
	snapToWall,
	WALL_LABELS,
	WALLS,
	wallLength,
	wallRange
} from './model/room';
export { parsePlan, PLAN_FILE_MAX_BYTES, stringifyPlan } from './model/serialize';
export { oneOf } from './model/guards';
export type {
	Analysis,
	CatalogCategory,
	CatalogEntry,
	Connection,
	Corner,
	Cutout,
	Finding,
	ItemData,
	ItemKind,
	ItemSpecs,
	Opening,
	PlanData,
	RoomData,
	SpecKey,
	Underlay,
	WattsBasis,
	Wall
} from './model/types';
export { default as ItemGlyph } from './ui/ItemGlyph.svelte';
export { default as PlanPreview } from './ui/PlanPreview.svelte';
export { renderPlanImage } from './lib/plan-image';
export { default as RoomOutline } from './ui/RoomOutline.svelte';
export { default as XrayOverlay } from './ui/XrayOverlay.svelte';
export { SHOP_URL, shopProductUrl, type PlannerFeed, type ShopFeed } from './model/sync/feeds';
