// ─────────────────────────────────────────────────────────────────────────────
// 파일 내려받기·읽기 도우미입니다. 서버가 없으므로 파일은 모두 브라우저 안에서 만들고 읽습니다.
// ─────────────────────────────────────────────────────────────────────────────

/** Blob(파일 내용 덩어리)을 지정한 이름의 파일로 내려받습니다. */
export function downloadBlob(filename: string, blob: Blob): void {
	// Blob을 가리키는 임시 주소(blob:...)를 만듭니다.
	const url = URL.createObjectURL(blob);
	// 화면에 붙이지 않은 <a> 요소를 하나 만듭니다.
	const link = document.createElement('a');
	// 링크 주소를 임시 주소로 정합니다.
	link.href = url;
	// download 속성이 있으면 브라우저가 열지 않고 이 이름으로 저장합니다.
	link.download = filename;
	// 코드로 클릭해 내려받기를 시작합니다.
	link.click();
	// 내려받기가 비동기로 시작하는 브라우저가 있어, 주소 해제는 다음 차례로 미룹니다(메모리 정리).
	setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** 글자를 파일로 내려받습니다. 기본 형식은 JSON입니다. */
export function downloadText(filename: string, text: string, type = 'application/json'): void {
	// 글자를 Blob으로 감싸 위 함수에 넘깁니다.
	downloadBlob(filename, new Blob([text], { type }));
}

/** 파일 읽기 결과입니다. 성공이면 글자, 실패면 사용자에게 보여 줄 이유를 담습니다. */
export type TextFileResult = { ok: true; text: string } | { ok: false; error: string };

// 바이트 수를 "3MB"처럼 읽기 쉬운 글자로 바꿉니다.
const megabytes = (bytes: number) => `${Math.round(bytes / 1024 / 1024)}MB`;

/**
 * 사용자가 고른 파일을 글자로 읽습니다. 한도보다 크면 읽지 않고(아주 큰 파일로 탭이 멈추지 않게) 이유를
 * 돌려주고, 읽다가 실패해도(파일을 옮기거나 지운 경우 등) 던지지 않고 이유를 돌려줍니다.
 */
export async function readTextFile(file: File, maxBytes: number): Promise<TextFileResult> {
	// 읽기 전에 크기부터 봅니다. file.size는 파일을 열지 않아도 알 수 있습니다.
	if (file.size > maxBytes) {
		return {
			ok: false,
			error: `파일이 너무 큽니다(${megabytes(file.size)}). ${megabytes(maxBytes)} 이하의 파일을 골라 주세요.`
		};
	}
	try {
		// File.text()는 파일 내용을 UTF-8 글자로 읽는 Promise를 돌려줍니다.
		return { ok: true, text: await file.text() };
	} catch {
		// 읽기 실패는 오류를 던지지 않고 결과 값으로 알려, 부르는 쪽이 try/catch 없이 처리하게 합니다.
		return { ok: false, error: '파일을 읽지 못했습니다. 파일을 다시 골라 주세요.' };
	}
}
