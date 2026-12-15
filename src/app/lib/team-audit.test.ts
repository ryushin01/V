import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/*
 * 팀 점검(이슈 #70)의 수용 기준을 저장소 파일로 확인합니다.
 * AC1: 운영 응답 헤더(static/_headers)에 HSTS가 있고 기존 보안 헤더가 빠지지 않았는지.
 * AC2: 건너뛴 테스트마다 이유가 있는지(조건 없는 건너뜀·.only 없음, 조건부 건너뜀은 바로 위에 사유 주석).
 */

// 모든 응답(`/*`) 묶음의 헤더를 이름(소문자) → 값으로 모읍니다.
function headersForAllPaths(): Map<string, string> {
	const lines = readFileSync('static/_headers', 'utf8').split('\n');
	const headers = new Map<string, string>();
	// 들여쓴 줄만 그 경로의 헤더이고, 빈 줄이나 다음 경로에서 묶음이 끝납니다.
	for (const line of lines.slice(lines.indexOf('/*') + 1)) {
		if (!/^\s+\S/.test(line)) break;
		const colon = line.indexOf(':');
		headers.set(line.slice(0, colon).trim().toLowerCase(), line.slice(colon + 1).trim());
	}
	return headers;
}

describe('AC1. 모든 응답의 보안 헤더', () => {
	it('Strict-Transport-Security를 1년 이상, 하위 도메인 포함으로 보낸다', () => {
		const hsts = headersForAllPaths().get('strict-transport-security') ?? '';
		const maxAge = Number(/max-age=(\d+)/i.exec(hsts)?.[1] ?? 0);

		expect(maxAge).toBeGreaterThanOrEqual(31536000);
		expect(hsts).toMatch(/;\s*includeSubDomains/i);
	});

	it('HSTS를 더하면서 기존 보안 헤더를 빼지 않았다', () => {
		const names = [...headersForAllPaths().keys()];

		expect(names).toEqual(
			expect.arrayContaining([
				'content-security-policy',
				'x-frame-options',
				'x-content-type-options',
				'referrer-policy',
				'permissions-policy',
				'cross-origin-opener-policy'
			])
		);
	});
});

// 이 파일은 검색 패턴을 글자로 담고 있어 검사 대상에서 뺍니다.
const SELF = 'src/app/lib/team-audit.test.ts';

// 단위·컴포넌트(src의 *.test.ts)와 E2E(e2e의 *.ts) 테스트 파일을 모읍니다.
function testFiles(): string[] {
	const inSrc = readdirSync('src', { recursive: true, encoding: 'utf8' })
		.filter((file) => file.endsWith('.test.ts'))
		.map((file) => join('src', file));
	const inE2e = readdirSync('e2e', { recursive: true, encoding: 'utf8' })
		.filter((file) => file.endsWith('.ts'))
		.map((file) => join('e2e', file));
	return [...inSrc, ...inE2e].filter((file) => file.split('\\').join('/') !== SELF);
}

type Skip = { where: string; kind: string; conditional: boolean; commentAbove: boolean };

// test·it·describe(.describe)의 skip·skipIf·runIf·fixme·only·todo 호출을 모두 찾습니다.
const SKIP_CALL =
	/\b(?:test|it|describe)(?:\.describe)?\.(skip|skipIf|runIf|fixme|only|todo)\s*\(/g;

function findSkips(): Skip[] {
	const found: Skip[] = [];
	for (const file of testFiles()) {
		const source = readFileSync(file, 'utf8');
		const lines = source.split('\n');
		for (const match of source.matchAll(SKIP_CALL)) {
			const kind = match[1];
			const lineIndex = source.slice(0, match.index).split('\n').length - 1;
			// 괄호 뒤 첫 인자: 글자(테스트 제목)나 빈 괄호면 조건 없는 건너뜀입니다.
			const firstArg = source.slice(match.index + match[0].length).trimStart();
			const conditional = kind === 'skipIf' || kind === 'runIf' || !/^(?:['"`]|\))/.test(firstArg);
			const above = (lines[lineIndex - 1] ?? '').trim();
			found.push({
				where: `${file}:${lineIndex + 1}`,
				kind,
				conditional,
				commentAbove: above.startsWith('//') || above.endsWith('*/')
			});
		}
	}
	return found;
}

describe('AC2. 건너뛴 테스트의 이유', () => {
	it('.only로 다른 테스트를 몰래 건너뛰는 곳이 없다', () => {
		expect(findSkips().filter((skip) => skip.kind === 'only')).toEqual([]);
	});

	it('이유 없는(조건 없는) 건너뜀·todo가 없다', () => {
		const unconditional = findSkips().filter(
			(skip) => skip.kind !== 'only' && (skip.kind === 'todo' || !skip.conditional)
		);

		expect(unconditional).toEqual([]);
	});

	it('조건부 건너뜀은 바로 위 줄에 사유 주석이 있다', () => {
		const withoutReason = findSkips().filter(
			(skip) => skip.kind !== 'only' && skip.conditional && !skip.commentAbove
		);

		expect(withoutReason).toEqual([]);
	});

	it('검사가 실제로 건너뜀을 찾는다(e2e/visual.spec.ts의 Linux 전용 건너뜀)', () => {
		// 검색이 망가져 아무것도 못 찾으면 위 검사들이 늘 통과하므로, 알려진 1건을 찾는지 확인합니다.
		expect(findSkips().map((skip) => skip.where.split(':')[0])).toContain(
			join('e2e', 'visual.spec.ts')
		);
	});
});
