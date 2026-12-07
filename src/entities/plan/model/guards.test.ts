import { describe, expect, it } from 'vitest';
import { finite, isRecord, keysOf, oneOf, parseAll, parseJson } from './guards';

describe('검사 함수', () => {
	it('isRecord는 배열·null이 아닌 객체만 인정한다', () => {
		expect(isRecord({ a: 1 })).toBe(true);
		expect(isRecord([])).toBe(false);
		expect(isRecord(null)).toBe(false);
	});

	it('finite는 유한한 숫자만 인정한다', () => {
		expect(finite(3)).toBe(true);
		expect(finite(Number.NaN)).toBe(false);
		expect(finite('3')).toBe(false);
	});

	it('oneOf는 목록에 있는 글자만 인정한다', () => {
		const walls = ['north', 'south'] as const;
		expect(oneOf(walls, 'north')).toBe(true);
		expect(oneOf(walls, 'east')).toBe(false);
		expect(oneOf(walls, 1)).toBe(false);
	});

	it('keysOf는 자기 키만 돌려준다', () => {
		expect(keysOf({ a: 1, b: 2 })).toEqual(['a', 'b']);
	});

	it('parseJson은 잘못된 글자에서 던지지 않는다', () => {
		expect(parseJson('{"a":1}')).toEqual({ ok: true, value: { a: 1 } });
		expect(parseJson('{')).toEqual({ ok: false });
	});

	it('parseAll은 하나라도 틀리면 null을 돌려준다', () => {
		const number = (raw: unknown) => (typeof raw === 'number' ? raw : null);
		expect(parseAll([1, 2], number)).toEqual([1, 2]);
		expect(parseAll([1, 'x'], number)).toBeNull();
	});
});
