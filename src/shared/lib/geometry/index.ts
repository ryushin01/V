// ─────────────────────────────────────────────────────────────────────────────
// 도형 계산 모음입니다. 배치도의 모든 좌표는 cm 단위이고, 화면 픽셀로 바꾸는 일은 화면 쪽에서 합니다.
// 여기 함수들은 화면(DOM)을 전혀 모르는 "순수 함수"라서 단위 테스트로 쉽게 검사할 수 있습니다.
// ─────────────────────────────────────────────────────────────────────────────

/** 평면 위의 한 점입니다. x는 오른쪽, y는 아래쪽으로 커집니다(화면 좌표와 같은 방향). */
export interface Point {
	// 가로 위치(cm)
	x: number;
	// 세로 위치(cm)
	y: number;
}

/** 중심과 크기, 시계 방향 각도(도)로 나타낸 사각형입니다. 책상·모니터 같은 물건 하나가 이 모양입니다. */
export interface RotatedRect {
	// 중심의 x(cm)
	cx: number;
	// 중심의 y(cm)
	cy: number;
	// 회전하기 전의 가로 길이(cm)
	width: number;
	// 회전하기 전의 세로 길이(깊이, cm)
	depth: number;
	// 시계 방향 회전 각도(도). 0이면 회전하지 않은 상태입니다.
	rotation: number;
}

/** 도형을 감싸는 가장 작은 축 정렬 사각형(경계 상자)입니다. 빠른 1차 판정에 씁니다. */
export interface Bounds {
	// 가장 왼쪽 x
	minX: number;
	// 가장 위쪽 y
	minY: number;
	// 가장 오른쪽 x
	maxX: number;
	// 가장 아래쪽 y
	maxY: number;
}

// 1도를 라디안으로 바꾸는 값입니다. Math.cos·Math.sin은 라디안을 받기 때문에 필요합니다.
const DEGREE = Math.PI / 180;
// 겹침 판정의 허용 오차(cm)입니다. 0.01cm보다 덜 겹치면 "맞닿았을 뿐"으로 봅니다(부동소수점 오차 대비).
const OVERLAP_EPSILON = 0.01;

/** 각도를 0 이상 360 미만으로 맞춥니다. 예: -15 → 345, 370 → 10 */
export function normalizeAngle(angle: number): number {
	// JS의 %는 음수에서 음수를 돌려주므로(-15 % 360 = -15) 360을 더한 뒤 한 번 더 나머지를 구합니다.
	return ((angle % 360) + 360) % 360;
}

/**
 * 사각형 안쪽 좌표(중심 기준, 회전 전)를 방 좌표로 바꿉니다.
 * 예: 책상 중심에서 오른쪽으로 10cm인 점이, 책상이 90도 돌아가 있으면 방에서는 어디인지 구합니다.
 */
export function localToWorld(rect: RotatedRect, lx: number, ly: number): Point {
	// 회전 각도를 라디안으로 바꿉니다.
	const angle = rect.rotation * DEGREE;
	// 회전 행렬에 쓸 cos·sin 값을 한 번만 구해 둡니다.
	const cos = Math.cos(angle);
	const sin = Math.sin(angle);
	// 2차원 회전 공식(x' = x·cos − y·sin, y' = x·sin + y·cos)으로 돌린 뒤 중심만큼 옮깁니다.
	return { x: rect.cx + lx * cos - ly * sin, y: rect.cy + lx * sin + ly * cos };
}

/** 회전한 사각형의 네 꼭짓점을 왼쪽 위부터 시계 방향으로 돌려줍니다. */
export function corners(rect: RotatedRect): Point[] {
	// 중심에서 각 변까지의 거리(절반 크기)입니다.
	const hw = rect.width / 2;
	const hd = rect.depth / 2;
	return [
		// 왼쪽 위
		localToWorld(rect, -hw, -hd),
		// 오른쪽 위
		localToWorld(rect, hw, -hd),
		// 오른쪽 아래
		localToWorld(rect, hw, hd),
		// 왼쪽 아래
		localToWorld(rect, -hw, hd)
	];
}

/** 점 목록을 감싸는 경계 상자를 구합니다. */
export function boundsOf(points: Point[]): Bounds {
	return {
		// 펼침 연산자(...)로 배열을 Math.min의 인자 여러 개로 풀어 넘깁니다.
		minX: Math.min(...points.map((p) => p.x)),
		minY: Math.min(...points.map((p) => p.y)),
		maxX: Math.max(...points.map((p) => p.x)),
		maxY: Math.max(...points.map((p) => p.y))
	};
}

/** 도형을 한 축(방향)에 비췄을 때 생기는 그림자의 [시작, 끝]입니다. 분리축 정리에 씁니다. */
function projectionRange(points: Point[], axis: Point): [number, number] {
	// 아직 아무 점도 보지 않았으므로 최솟값은 +∞, 최댓값은 −∞에서 시작합니다.
	let min = Infinity;
	let max = -Infinity;
	for (const point of points) {
		// 내적(dot product)이 곧 그 축 위의 위치입니다.
		const value = point.x * axis.x + point.y * axis.y;
		min = Math.min(min, value);
		max = Math.max(max, value);
	}
	return [min, max];
}

/** 다각형 각 변에 수직인 방향(법선)을 길이 1로 구합니다. 이 방향들이 겹침을 검사할 축입니다. */
function edgeNormals(points: Point[]): Point[] {
	return points.map((point, index) => {
		// 다음 꼭짓점(마지막 다음은 처음으로 돌아감)
		const next = points[(index + 1) % points.length];
		// 변의 방향 벡터
		const dx = next.x - point.x;
		const dy = next.y - point.y;
		// 길이로 나눠 길이 1로 만듭니다. 길이가 0인 변(같은 점)은 0으로 나누지 않게 1을 씁니다.
		const length = Math.hypot(dx, dy) || 1;
		// (dx, dy)를 90도 돌린 (−dy, dx)가 법선입니다.
		return { x: -dy / length, y: dx / length };
	});
}

/**
 * 분리축 정리(SAT)로 볼록 다각형 두 개가 겹치는지 판정합니다.
 * "두 도형 사이에 칼을 넣을 수 있는 방향이 하나라도 있으면 겹치지 않는다"는 원리입니다.
 * 변이 맞닿기만 한 경우는 겹침이 아닙니다.
 */
export function polygonsOverlap(a: Point[], b: Point[]): boolean {
	// 두 도형의 모든 변 법선이 검사할 후보 축입니다.
	for (const axis of [...edgeNormals(a), ...edgeNormals(b)]) {
		// 각 도형을 그 축에 비춘 구간
		const [minA, maxA] = projectionRange(a, axis);
		const [minB, maxB] = projectionRange(b, axis);
		// 두 구간이 떨어져 있으면(오차 이하로만 닿으면) 이 축이 칼이 들어갈 틈이므로 겹치지 않습니다.
		if (maxA - minB <= OVERLAP_EPSILON || maxB - minA <= OVERLAP_EPSILON) return false;
	}
	// 어느 축에서도 틈이 없으면 겹칩니다.
	return true;
}

/** 점에서 선분 AB까지의 가장 짧은 거리입니다. */
export function distanceToSegment(point: Point, a: Point, b: Point): number {
	// 선분의 방향 벡터
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	// 선분 길이의 제곱(제곱근을 피하려고 제곱으로 씀)
	const lengthSquared = dx * dx + dy * dy;
	// t는 선분 위에서 점과 가장 가까운 위치의 비율(0이면 A, 1이면 B)입니다. 선분 밖으로 나가지 않게 0~1로 자릅니다.
	const t =
		lengthSquared === 0
			? 0
			: Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared));
	// 그 위치와 점 사이의 거리를 구합니다.
	return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

/** 점이 볼록 다각형 안(경계 포함)에 있는지 봅니다. */
export function pointInConvex(point: Point, polygon: Point[]): boolean {
	// 처음 본 "어느 쪽인지"를 기억합니다. 0은 아직 모름입니다.
	let sign = 0;
	for (let index = 0; index < polygon.length; index += 1) {
		// 변 하나의 두 끝점
		const a = polygon[index];
		const b = polygon[(index + 1) % polygon.length];
		// 외적의 부호로 점이 변의 왼쪽인지 오른쪽인지 알 수 있습니다.
		const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
		// 변 위에 딱 놓인 점(외적이 0에 가까움)은 판정에서 건너뜁니다.
		if (Math.abs(cross) < 1e-9) continue;
		const current = Math.sign(cross);
		// 한 변이라도 반대쪽이면 다각형 밖입니다.
		if (sign !== 0 && current !== sign) return false;
		sign = current;
	}
	// 모든 변에서 같은 쪽이면 안쪽입니다.
	return true;
}

/** 점에서 볼록 다각형까지의 거리입니다. 안쪽이면 0입니다. */
export function distanceToPolygon(point: Point, polygon: Point[]): number {
	// 안에 있으면 거리는 0입니다.
	if (pointInConvex(point, polygon)) return 0;
	// 밖이면 모든 변까지의 거리 중 가장 짧은 값이 답입니다.
	let minimum = Infinity;
	for (let index = 0; index < polygon.length; index += 1) {
		minimum = Math.min(
			minimum,
			distanceToSegment(point, polygon[index], polygon[(index + 1) % polygon.length])
		);
	}
	return minimum;
}

/** 두 점 사이의 직선거리입니다(피타고라스 정리). */
export function distance(a: Point, b: Point): number {
	// Math.hypot(x, y)는 √(x² + y²)를 계산합니다.
	return Math.hypot(a.x - b.x, a.y - b.y);
}
