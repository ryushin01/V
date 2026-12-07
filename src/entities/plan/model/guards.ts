/** 파일·공유 링크에서 온 값을 검사할 때 쓰는 공통 판별 함수입니다. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

export const finite = (value: unknown): value is number =>
	typeof value === 'number' && Number.isFinite(value);

/** 값이 정해진 목록(벽 방향, 모서리 등) 중 하나인지 봅니다. 맞으면 그 목록의 타입으로 좁혀집니다. */
export const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
	typeof value === 'string' && list.some((item) => item === value);

/**
 * 객체의 키를 키 타입 그대로 돌려줍니다. Object.keys는 늘 string[]을 돌려주므로, 코드에 적어 둔 설정 객체
 * (런타임에 키가 늘지 않는 것)에만 씁니다.
 */
export const keysOf = <K extends string>(record: Readonly<Record<K, unknown>>): K[] =>
	Object.keys(record).filter((key): key is K => Object.hasOwn(record, key));

/** JSON 글자를 읽습니다. 형식이 틀리면 던지지 않고 ok: false를 돌려줍니다. */
export function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
	try {
		return { ok: true, value: JSON.parse(text) };
	} catch {
		return { ok: false };
	}
}

/**
 * 목록의 항목을 모두 검사합니다. 하나라도 null(잘못된 항목)이면 목록 전체를 null로 돌려줍니다.
 * `list.map(parse)` 뒤에 `as T[]`로 단언하지 않아도 되도록 타입을 좁혀 줍니다.
 */
export function parseAll<T>(
	list: readonly unknown[],
	parse: (raw: unknown) => T | null
): T[] | null {
	const out: T[] = [];
	for (const raw of list) {
		const value = parse(raw);
		if (value === null) return null;
		out.push(value);
	}
	return out;
}
