import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OnNavigate } from '$app/navigation';
import { crossfadeNavigation } from './viewTransition';

/** 시험에 필요한 값만 채운 화면 이동입니다. */
function navigation(from: string, to: string): OnNavigate {
	return {
		from: { url: new URL(from, 'http://localhost') },
		to: { url: new URL(to, 'http://localhost') },
		complete: Promise.resolve()
	} as unknown as OnNavigate;
}

describe('화면 전환', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		Reflect.deleteProperty(document, 'startViewTransition');
	});

	it('지원하지 않는 브라우저에서는 아무것도 하지 않는다', () => {
		expect(crossfadeNavigation(navigation('/', '/plans/a'))).toBeUndefined();
	});

	it('다른 화면으로 옮길 때 View Transition을 시작한다', async () => {
		const start = vi.fn((update: () => Promise<void>) => void update());
		Object.assign(document, { startViewTransition: start });
		vi.stubGlobal('matchMedia', () => ({ matches: false }));
		await crossfadeNavigation(navigation('/', '/plans/a'));
		expect(start).toHaveBeenCalledOnce();
	});

	it('같은 화면 안 이동과 동작 줄이기에서는 시작하지 않는다', () => {
		const start = vi.fn();
		Object.assign(document, { startViewTransition: start });
		vi.stubGlobal('matchMedia', () => ({ matches: false }));
		expect(crossfadeNavigation(navigation('/', '/#plans'))).toBeUndefined();
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		expect(crossfadeNavigation(navigation('/', '/plans/a'))).toBeUndefined();
		expect(start).not.toHaveBeenCalled();
	});
});
