import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';

describe('한글 웹 폰트', () => {
	it('화면 글자 파일에 소스의 한글·기호가 모두 들어 있다 (빠졌으면 pnpm fonts)', () => {
		const output = execFileSync('node', ['scripts/build-fonts.mjs', '--check'], {
			encoding: 'utf8'
		});
		expect(output).toContain('OK');
		// 원본 글꼴을 읽고 Svelte 파일을 파싱하느라 몇 초 걸리므로, 다른 테스트와 함께 돌 때도 넉넉히 기다립니다.
	}, 30_000);
});
