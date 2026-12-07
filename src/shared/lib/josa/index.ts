// ─────────────────────────────────────────────────────────────────────────────
// 한국어 조사(이/가, 을/를, 과/와 …)를 앞 단어의 받침에 맞게 고릅니다.
// 예: "책상이 겹칩니다", "의자가 겹칩니다"처럼 안내 문구를 자연스럽게 만들 때 씁니다.
// ─────────────────────────────────────────────────────────────────────────────

// 숫자를 한국어로 읽을 때 받침이 있는 것: 0(영), 1(일), 3(삼), 6(육), 7(칠), 8(팔)
const DIGIT_HAS_FINAL = new Set(['0', '1', '3', '6', '7', '8']);
// 영어 글자를 읽을 때 받침이 생기는 것: L(엘), M(엠), N(엔), R(알)
const LETTER_HAS_FINAL = new Set(['L', 'M', 'N', 'R']);

/** 단어의 마지막 글자에 받침이 있는지 봅니다. */
function hasFinalConsonant(word: string): boolean {
	// 앞뒤 공백을 빼고 마지막 한 글자만 봅니다.
	const last = word.trim().slice(-1);
	// 글자의 유니코드 번호
	const code = last.charCodeAt(0);
	// 한글 완성형(가~힣)이면 (번호 − 가) ÷ 28의 나머지가 0이 아닐 때 받침이 있습니다(한글 조합 규칙).
	if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
	// 숫자로 끝나면 읽는 소리로 판단합니다.
	if (DIGIT_HAS_FINAL.has(last)) return true;
	// 영어로 끝나면 대문자로 바꿔 읽는 소리로 판단합니다. 나머지는 받침 없음으로 봅니다.
	return LETTER_HAS_FINAL.has(last.toUpperCase());
}

/** 단어 끝소리에 맞는 조사만 고릅니다. 따옴표로 감싼 이름처럼 단어와 조사 사이에 글자가 낄 때 씁니다. */
export function particle(word: string, withFinal: string, withoutFinal: string): string {
	// 받침이 있으면 앞의 조사(이·을·과), 없으면 뒤의 조사(가·를·와)를 고릅니다.
	return hasFinalConsonant(word) ? withFinal : withoutFinal;
}

/** 단어 끝소리에 맞는 조사를 붙입니다. 예: josa('책상', '이', '가') → '책상이' */
export function josa(word: string, withFinal: string, withoutFinal: string): string {
	// 단어 뒤에 고른 조사를 그대로 이어 붙입니다.
	return `${word}${particle(word, withFinal, withoutFinal)}`;
}
