// // 배치도 데이터의 모양(타입)을 모아 둔 파일입니다. 저장·공유·카탈로그가 모두 이 모양을 씁니다.
// // 길이는 cm, 각도는 도(°), 방향은 north=위, south=아래, west=왼쪽, east=오른쪽입니다.
export type Wall = 'north' | 'east' | 'south' | 'west';

export interface Opening {
	id: string;
	kind: 'door' | 'window';
	/** 이 문·창문이 있는 벽 */
	wall: Wall;
	/** 벽의 시작점(북·남 벽은 왼쪽, 동·서 벽은 위쪽)에서 개구부 시작까지의 거리(cm) */
	offset: number;
	/** 문·창문의 너비(cm) */
	width: number;
	/** 문 경첩이 있는 쪽 */
	hinge: 'start' | 'end';
}

export type Corner = 'nw' | 'ne' | 'se' | 'sw';

/** 방의 모서리에서 잘라 낸 직사각형입니다. ㄱ자, ㄴ자, T자 방을 만듭니다. */
export interface Cutout {
	id: string;
	corner: Corner;
	width: number;
	depth: number;
}

/** 방 하나: 크기, 문·창문 목록, 잘라 낸 모서리 목록(없으면 직사각형) */
export interface RoomData {
	width: number;
	depth: number;
	openings: Opening[];
	cutouts?: Cutout[];
}

/** 배치도 아래에 깔아 두는 평면도 이미지입니다. */
export interface Underlay {
	/** 이미지 데이터(브라우저 안에서 만든 data URL) */
	src: string;
	/** 원본 이미지 크기(px) */
	pixelWidth: number;
	pixelHeight: number;
	/** 이미지 왼쪽 위의 방 기준 위치(cm) */
	x: number;
	y: number;
	/** 한 픽셀이 실제 몇 cm인지(축척) */
	cmPerPixel: number;
	/** 불투명도(0~1). 낮을수록 배치가 잘 보입니다. */
	opacity: number;
}

/** 방에 놓인 물건 하나. 카탈로그 항목을 가리키고 위치·회전·가격만 따로 가집니다. */
export interface ItemData {
	id: string;
	/** 어느 카탈로그 항목인지(내 제품이면 그 제품의 id) */
	catalogId: string;
	/** 비어 있으면 카탈로그 이름을 씁니다. */
	label: string;
	/** 물건 중심의 방 기준 위치(cm) */
	x: number;
	y: number;
	/** 시계 방향 회전각(°) */
	rotation: number;
	/** 이 물건의 가격(원). 가상 값이어도 됩니다. */
	price: number;
	/** 카탈로그 기본값 대신 쓸 사용자 규격 */
	specs?: ItemSpecs;
}

/** 사용자가 고칠 수 있는 규격 항목 */
export type SpecKey = 'width' | 'depth' | 'watts' | 'cable' | 'diagonalInch' | 'ports';
/** 일부 규격만 적어도 되는 규격 묶음 */
export type ItemSpecs = Partial<Record<SpecKey, number>>;

/** 배치도 한 장의 전부입니다. 파일·IndexedDB·공유 링크에 이 모양으로 저장합니다. */
export interface PlanData {
	/** 저장 형식 번호 */
	version: 1;
	id: string;
	name: string;
	room: RoomData;
	items: ItemData[];
	/** 마지막으로 고친 시각(밀리초). 목록 정렬에 씁니다. */
	updatedAt: number;
	/** 배치도 아래에 깔아 둔 평면도 이미지(없을 수 있음) */
	underlay?: Underlay;
	/** 이 배치도에 쓴 직접 등록 제품. 파일과 공유 링크로 옮겨도 열리도록 함께 담습니다. */
	customEntries?: CatalogEntry[];
}

/** 물건의 종류. 겹침·전력·시청 거리 같은 점검 규칙이 이 값으로 갈립니다. */
export type ItemKind =
	| 'desk'
	| 'stand'
	| 'chair'
	| 'sofa'
	| 'monitor'
	| 'tv'
	| 'pc'
	| 'console'
	| 'laptop'
	| 'keyboard'
	| 'mouse'
	| 'mousepad'
	| 'palmrest'
	| 'lightbar'
	| 'arm'
	| 'footrest'
	| 'headphones'
	| 'earphones'
	| 'audio-device'
	| 'handheld'
	| 'holder'
	| 'hub'
	| 'decor'
	| 'shelf'
	| 'lamp'
	| 'speaker'
	| 'subwoofer'
	| 'soundbar'
	| 'receiver'
	| 'outlet'
	| 'strip';

/** floor: 바닥, surface: 책상·장 위, cable: 바닥 배선, wall: 벽 */
/** mat: 위에 다른 물건을 올리는 패드, mount: 모니터·책상에 붙이는 조명과 암 */
export type ItemLayer = 'floor' | 'surface' | 'cable' | 'wall' | 'mat' | 'mount';

/** 카탈로그 탭에 보이는 큰 분류 */
export type CatalogCategory =
	'furniture' | 'display' | 'computing' | 'input' | 'audio' | 'personal' | 'accessory' | 'power';

/** 카탈로그의 제품 하나(크기·전력·그림 등). 배치도의 물건은 이것을 가리킵니다. */
export interface CatalogEntry {
	id: string;
	name: string;
	category: CatalogCategory;
	/** 종류와 놓이는 층 */
	kind: ItemKind;
	/** 앞뒤·좌우 크기(cm) */
	width: number;
	depth: number;
	layer: ItemLayer;
	/** 소비 전력(W), 전원이 필요 없으면 0 */
	watts: number;
	/** 전원 케이블 길이(cm) */
	cable: number;
	/** 멀티탭이면 꽂을 수 있는 구멍 수 */
	ports?: number;
	/** 멀티탭이 견디는 정격 전력(W) */
	ratedWatts?: number;
	/** 모니터·TV의 화면 대각선(인치). 시청 거리 계산에 씁니다. */
	diagonalInch?: number;
	/** true면 책상이나 장 위에 있어야 합니다. */
	requiresSupport?: boolean;
	/** 사용자가 직접 등록한 제품 */
	custom?: boolean;
	/** 'estimate'면 제조사 치수를 찾지 못해 비슷한 제품으로 추정한 값입니다. */
	dimsBasis?: 'estimate';
	/** 실제 제품이면 제조사 이름 */
	brand?: string;
	/** 실물을 닮은 모델별 일러스트 (entities/plan/ui/model-glyphs.ts) */
	glyph?: string;
	/** 검색할 때 함께 비교하는 별칭 */
	keywords?: readonly string[];
	/** 소비 전력 값의 기준. 없으면 카탈로그 기본값입니다. */
	wattsBasis?: WattsBasis;
	/**
	 * My-First-Gear 쇼핑몰에서 파는 제품이면 상품 slug와 판매가(원)입니다. 놓을 때 가격 기본값으로 씁니다.
	 * imported는 쇼핑몰 피드에서 가져온 항목(V 카탈로그에 원래 없던 제품), discontinued는 쇼핑몰에서 판매를 마친 항목입니다.
	 */
	shop?: { slug: string; price: number; imported?: boolean; discontinued?: boolean };
}

/** 소비 전력 값을 어디서 얻었는지(최대·일반·정격·제조사 표기·전원장치·실측·추정 등) */
export type WattsBasis =
	| 'max'
	| 'typical'
	| 'rated'
	| 'listed'
	| 'psu'
	| 'adapter'
	| 'measured'
	| 'estimate'
	| 'usb'
	| 'default';

/** 점검 결과의 심각도: 오류 / 주의 / 문제 없음 */
export type FindingSeverity = 'error' | 'warning' | 'ok';

// // 점검 결과의 종류를 구분하는 이름표입니다.
type FindingCode =
	| 'out-of-room'
	| 'overlap'
	| 'door-swing'
	| 'no-support'
	| 'chair-clearance'
	| 'blocked-route'
	| 'tv-distance'
	| 'monitor-distance'
	| 'no-outlet'
	| 'no-port'
	| 'strip-unplugged'
	| 'cable-short'
	| 'over-capacity';

/** 점검에서 찾은 문제(또는 통과) 하나 */
export interface Finding {
	id: string;
	code: FindingCode;
	severity: FindingSeverity;
	/** 이 결과와 관련된 물건 id들(눌렀을 때 그 물건을 가리키는 데 씀) */
	itemIds: string[];
	title: string;
	detail: string;
}

/** 콘센트·멀티탭에서 기기까지 이은 전원 선 하나 */
export interface Connection {
	fromId: string;
	toId: string;
	length: number;
	/** 선 길이가 모자란지 */
	tooShort: boolean;
}

/** 전력 요약: 총 소비 전력, 꽂힌 구멍 수, 연결된 기기 수 */
export interface PowerSummary {
	totalWatts: number;
	portsUsed: number;
	portsTotal: number;
	devices: number;
	connected: number;
}

/** 배치도 점검 결과 전체 */
export interface Analysis {
	findings: Finding[];
	connections: Connection[];
	power: PowerSummary;
	cost: number;
	errorCount: number;
	warningCount: number;
}
