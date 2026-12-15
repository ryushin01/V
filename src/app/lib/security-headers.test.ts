import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Cloudflare Pages 응답 헤더 파일에서 모든 응답(`/*`) 묶음의 헤더 줄만 모읍니다.
function headersForAllPaths(): string[] {
	const lines = readFileSync('static/_headers', 'utf8').split('\n');
	const start = lines.indexOf('/*');
	const block: string[] = [];
	// 들여쓴 줄만 그 경로의 헤더이고, 빈 줄이나 다음 경로에서 묶음이 끝납니다.
	for (const line of lines.slice(start + 1)) {
		if (!/^\s+\S/.test(line)) break;
		block.push(line.trim());
	}
	return block;
}

describe('보안 응답 헤더(static/_headers)', () => {
	it('모든 응답에 HTTPS만 쓰도록 Strict-Transport-Security를 1년·하위 도메인 포함으로 보낸다', () => {
		// preload는 되돌리기 어려워 넣지 않습니다.
		expect(headersForAllPaths()).toContain(
			'Strict-Transport-Security: max-age=31536000; includeSubDomains'
		);
	});
});
