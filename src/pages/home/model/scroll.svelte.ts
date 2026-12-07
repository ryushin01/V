import { on } from 'svelte/events';

/** 페이지 스크롤 위치와 현재 구간을 한곳에서 읽습니다. */
export class ScrollTracker {
	// 스크롤 위치(y), 스크롤할 수 있는 최대 길이(max), 화면 높이(viewport), 지금 보는 구간 이름(section).
	y = $state(0);
	max = $state(0);
	viewport = $state(0);
	section = $state('소개');

	// 진행률(0~1)과 세 자리 퍼센트 글자(예: "042"). max가 0이면 0으로 둡니다.
	readonly progress = $derived(this.max > 0 ? Math.min(1, Math.max(0, this.y / this.max)) : 0);
	readonly percent = $derived(String(Math.round(this.progress * 100)).padStart(3, '0'));

	/** 구간 요소는 시작할 때 한 번만 찾습니다(첫 화면의 구간은 바뀌지 않음). */
	#sections: HTMLElement[] = [];
	#frame = 0;

	// 스크롤 위치·구간을 읽습니다. 화면 위쪽 40% 선을 넘은 마지막 구간을 현재 구간으로 봅니다.
	#update = () => {
		this.#frame = 0;
		this.y = window.scrollY;
		this.viewport = window.innerHeight;
		this.max = document.documentElement.scrollHeight - window.innerHeight;
		const line = window.innerHeight * 0.4;
		let current = this.section;
		for (const element of this.#sections) {
			if (element.getBoundingClientRect().top <= line) current = element.dataset.section ?? current;
		}
		this.section = current;
	};

	/** 스크롤 이벤트가 한 프레임에 여러 번 와도 위치는 한 번만 읽습니다. */
	#schedule = () => {
		if (!this.#frame) this.#frame = requestAnimationFrame(this.#update);
	};

	/** 등록을 해제하는 함수를 돌려줍니다. */
	start(): () => void {
		this.#sections = [...document.querySelectorAll<HTMLElement>('[data-section]')];
		this.#update();
		// 스크롤·창 크기 변경과, 내용 높이가 바뀌는 경우(글꼴 로딩 등)를 모두 지켜봅니다. 정리 함수에서 한꺼번에 해제합니다.
		const offs = [
			on(window, 'scroll', this.#schedule, { passive: true }),
			on(window, 'resize', this.#schedule)
		];
		const observer = new ResizeObserver(this.#schedule);
		observer.observe(document.body);
		return () => {
			cancelAnimationFrame(this.#frame);
			this.#frame = 0;
			for (const off of offs) off();
			observer.disconnect();
		};
	}

	/** 진행률(0~1) 위치로 이동합니다. 동작 줄이기를 켰거나 immediate면 부드럽게 움직이지 않고 바로 이동합니다. */
	scrollToProgress(ratio: number, immediate: boolean) {
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		window.scrollTo({
			top: Math.min(1, Math.max(0, ratio)) * this.max,
			behavior: immediate || reduced ? 'auto' : 'smooth'
		});
	}
}
