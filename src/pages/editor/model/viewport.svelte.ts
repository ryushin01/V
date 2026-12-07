// 도면 확대·이동 상태입니다. 확대 배율은 0.3~8배로 제한합니다.
const MIN_SCALE = 0.3;
const MAX_SCALE = 8;

/** 화면 좌표 = cm × scale + offset */
export class Viewport {
	// 화면(도면 영역) 크기, 배율, 이동량(offset).
	width = $state(0);
	height = $state(0);
	scale = $state(1.6);
	offsetX = $state(0);
	offsetY = $state(0);

	// 기본 배율(1.6)을 100%로 본 확대율.
	readonly zoomPercent = $derived(Math.round((this.scale / 1.6) * 100));

	/** 방 전체가 여백(padding) 안에 꼭 맞게 배율을 정하고 가운데로 옮깁니다. */
	fit(roomWidth: number, roomDepth: number, padding = 56) {
		if (this.width <= 0 || this.height <= 0) return;
		const scale = Math.min(
			(this.width - padding * 2) / roomWidth,
			(this.height - padding * 2) / roomDepth
		);
		this.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
		this.offsetX = (this.width - roomWidth * this.scale) / 2;
		this.offsetY = (this.height - roomDepth * this.scale) / 2;
	}

	/** (screenX, screenY) 점이 제자리에 있도록 factor배 확대·축소합니다. */
	zoomAt(screenX: number, screenY: number, factor: number) {
		const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, this.scale * factor));
		// 점 아래의 방 좌표가 변하지 않도록 이동량을 보정합니다.
		const ratio = next / this.scale;
		this.offsetX = screenX - (screenX - this.offsetX) * ratio;
		this.offsetY = screenY - (screenY - this.offsetY) * ratio;
		this.scale = next;
	}

	/** 화면 가운데를 기준으로 확대·축소합니다(버튼용). */
	zoomCenter(factor: number) {
		this.zoomAt(this.width / 2, this.height / 2, factor);
	}

	/** 화면을 dx, dy 픽셀만큼 옮깁니다. */
	panBy(dx: number, dy: number) {
		this.offsetX += dx;
		this.offsetY += dy;
	}

	/** 화면 좌표를 방 좌표(cm)로 바꿉니다. */
	toWorld(screenX: number, screenY: number) {
		return { x: (screenX - this.offsetX) / this.scale, y: (screenY - this.offsetY) / this.scale };
	}
}
