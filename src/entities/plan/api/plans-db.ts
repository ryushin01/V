// ─────────────────────────────────────────────────────────────────────────────
// 배치도와 내 제품을 브라우저의 IndexedDB에 저장·읽기·삭제합니다. 서버는 없습니다.
// IndexedDB는 브라우저 안의 작은 데이터베이스로, 요청(request)과 트랜잭션(transaction)이라는
// 이벤트 방식 API를 씁니다. 아래 transact()가 이를 async/await로 쓰기 쉽게 감쌉니다.
// ─────────────────────────────────────────────────────────────────────────────
import { registerCustomEntries } from '../model/catalog';
import { CUSTOM_PRODUCT_LIMIT } from '../model/custom-file';
import type { CatalogEntry, PlanData } from '../model/types';
import { announcePlanChange } from './plan-sync';

// 데이터베이스 이름
const DB_NAME = 'v-setup-planner';
// 배치도를 담는 저장소(테이블과 비슷한 것)
const STORE = 'plans';
// 직접 등록한 제품을 담는 저장소
const CUSTOM_STORE = 'custom-products';

/** 데이터베이스를 엽니다. 처음이거나 버전이 올라가면 저장소를 만듭니다. */
function openDatabase(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		// 두 번째 인자(2)는 스키마 버전입니다. 버전 1에는 내 제품 저장소가 없었습니다.
		const request = indexedDB.open(DB_NAME, 2);
		// 새로 만들거나 버전이 오를 때만 불립니다. 없는 저장소만 만들어 옛 데이터를 지키지 않고 보존합니다.
		request.onupgradeneeded = () => {
			const database = request.result;
			if (!database.objectStoreNames.contains(STORE)) {
				// keyPath: 'id'는 객체의 id 속성을 기본 키로 쓴다는 뜻입니다.
				database.createObjectStore(STORE, { keyPath: 'id' });
			}
			if (!database.objectStoreNames.contains(CUSTOM_STORE)) {
				database.createObjectStore(CUSTOM_STORE, { keyPath: 'id' });
			}
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

/**
 * 트랜잭션이 실패한 이유입니다. error 이벤트 때는 transaction.error가 아직 비어 있어(중단된 뒤에 채워짐)
 * 실패한 요청의 오류를 먼저 씁니다.
 */
function failure(event: Event, transaction: IDBTransaction): unknown {
	const { target } = event;
	// 이벤트를 일으킨 것이 트랜잭션 자신이 아니라 개별 요청이면 그 요청의 오류를 씁니다.
	const requestError =
		target !== null && target !== transaction && 'error' in target ? target.error : null;
	return requestError ?? transaction.error;
}

/**
 * 데이터베이스를 열고 트랜잭션 하나를 돌린 뒤 닫습니다. 트랜잭션이 끝까지 성공해야(complete) 결과를
 * 돌려줍니다. `work`가 abortWith로 넘긴 오류가 있으면 그 오류로, 아니면 실패한 요청의 오류로 거절합니다.
 * 트랜잭션은 "전부 성공하거나 전부 취소"되는 묶음이라, 중간에 실패해도 반쪽 저장이 남지 않습니다.
 */
async function transact<T>(
	storeNames: string | string[],
	mode: IDBTransactionMode,
	work: (transaction: IDBTransaction, abortWith: (error: Error) => void) => () => T
): Promise<T> {
	const database = await openDatabase();
	try {
		return await new Promise<T>((resolve, reject) => {
			const transaction = database.transaction(storeNames, mode);
			// 직접 중단한 이유(한도 초과 등). 있으면 브라우저 오류보다 먼저 보여 줍니다.
			let reason: Error | null = null;
			// work는 요청들을 걸어 두고, 끝난 뒤 결과를 읽는 함수를 돌려줍니다.
			const result = work(transaction, (error) => {
				reason = error;
				transaction.abort();
			});
			transaction.oncomplete = () => resolve(result());
			transaction.onerror = (event) => reject(reason ?? failure(event, transaction));
			transaction.onabort = (event) => reject(reason ?? failure(event, transaction));
		});
	} finally {
		// 성공하든 실패하든 연결은 꼭 닫습니다(안 닫으면 버전 올리기가 막힐 수 있음).
		database.close();
	}
}

/** 저장소 하나에 요청 하나를 보내고 그 결과를 돌려줍니다. */
function run<T>(
	mode: IDBTransactionMode,
	action: (store: IDBObjectStore) => IDBRequest<T>,
	storeName: string = STORE
): Promise<T> {
	return transact(storeName, mode, (transaction) => {
		const request = action(transaction.objectStore(storeName));
		// 트랜잭션이 끝난 뒤에 request.result를 읽어야 값이 확정되어 있습니다.
		return () => request.result;
	});
}

/** 저장된 배치도를 모두 읽어 최근에 고친 순서로 돌려줍니다. */
export async function listPlans(): Promise<PlanData[]> {
	const plans = await run<PlanData[]>('readonly', (store) => store.getAll());
	// 배치도에 담긴 내 제품 정의를 등록해 미리보기가 그릴 수 있게 합니다.
	for (const plan of plans) registerCustomEntries(plan.customEntries);
	// 최근에 저장한 것이 앞에 오도록 내림차순으로 정렬합니다.
	return plans.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** 배치도 하나를 읽습니다. 없으면 undefined입니다. */
export async function getPlan(id: string): Promise<PlanData | undefined> {
	const plan = await run<PlanData | undefined>('readonly', (store) => store.get(id));
	registerCustomEntries(plan?.customEntries);
	return plan;
}

/** 직접 등록한 제품 목록. 불러오면 배치도에 담긴 옛 사본보다 우선합니다. */
export async function listCustomProducts(): Promise<CatalogEntry[]> {
	const entries = await run<CatalogEntry[]>('readonly', (store) => store.getAll(), CUSTOM_STORE);
	// 두 번째 인자 true: 이미 등록된 것도 저장소의 최신 정의로 덮어씁니다.
	registerCustomEntries(entries, true);
	// 'ko'로 비교해 한글 이름이 가나다 순으로 나오게 합니다.
	return entries.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

/** 저장하면 내 제품이 한도를 넘을 때 던집니다. 아무것도 저장하지 않습니다. */
export class CustomProductLimitError extends Error {
	// readonly total: 저장하면 몇 개가 되는지(안내 문구에 씁니다)
	constructor(readonly total: number) {
		super(`내 제품은 ${CUSTOM_PRODUCT_LIMIT}개까지 둘 수 있습니다.`);
		this.name = 'CustomProductLimitError';
	}
}

/** 한도를 넘는지 확인한 뒤 내 제품을 넣습니다. 넘으면 트랜잭션을 되돌려 아무것도 저장하지 않습니다. */
function putCustomProducts(
	transaction: IDBTransaction,
	entries: readonly CatalogEntry[],
	abortWith: (error: Error) => void
) {
	const store = transaction.objectStore(CUSTOM_STORE);
	// 이미 저장된 id 목록을 먼저 읽습니다(내용 전체보다 가볍습니다).
	const keys = store.getAllKeys();
	keys.onsuccess = () => {
		// 기존 id와 새 id를 합치면(Set이라 같은 id는 한 번만 셈) 저장 후의 개수가 됩니다.
		const ids = new Set([...keys.result.map(String), ...entries.map((entry) => entry.id)]);
		if (ids.size > CUSTOM_PRODUCT_LIMIT) {
			abortWith(new CustomProductLimitError(ids.size));
			return;
		}
		for (const entry of entries) store.put(entry);
	};
}

/** 내 제품 하나를 저장합니다. */
export async function saveCustomProduct(entry: CatalogEntry): Promise<void> {
	await saveCustomProducts([entry]);
}

/**
 * 여러 제품을 한 트랜잭션으로 저장합니다. 하나라도 실패하거나 합계가 한도를 넘으면
 * 아무것도 저장하지 않습니다.
 */
export async function saveCustomProducts(entries: readonly CatalogEntry[]): Promise<void> {
	await transact(CUSTOM_STORE, 'readwrite', (transaction, abortWith) => {
		putCustomProducts(transaction, entries, abortWith);
		return () => undefined;
	});
	// 저장이 끝난 뒤에 화면용 등록과 다른 탭 알림을 합니다.
	registerCustomEntries(entries, true);
	announcePlanChange({ type: 'products' });
}

/** 내 제품 하나를 지웁니다. */
export async function deleteCustomProduct(id: string): Promise<void> {
	await run('readwrite', (store) => store.delete(id), CUSTOM_STORE);
	announcePlanChange({ type: 'products' });
}

/** 저장한 뒤 다른 탭에 알립니다. 같은 배치도를 연 탭은 이 알림으로 최신 내용을 다시 불러옵니다. */
export async function savePlan(plan: PlanData): Promise<void> {
	// put은 같은 id가 있으면 덮어쓰고 없으면 새로 넣습니다.
	await run('readwrite', (store) => store.put(plan));
	announcePlanChange({ type: 'saved', id: plan.id, updatedAt: plan.updatedAt });
}

/**
 * 백업 파일의 배치도와 내 제품을 한 트랜잭션으로 저장합니다. 내 제품이 한도를 넘거나 저장 공간이 모자라
 * 하나라도 실패하면 아무것도 저장하지 않습니다.
 */
export async function restoreBackup(
	plans: readonly PlanData[],
	products: readonly CatalogEntry[]
): Promise<void> {
	// 저장소 두 개를 한 트랜잭션으로 묶어 "배치도만 저장되고 제품은 빠진" 상태가 생기지 않게 합니다.
	await transact([STORE, CUSTOM_STORE], 'readwrite', (transaction, abortWith) => {
		putCustomProducts(transaction, products, abortWith);
		const planStore = transaction.objectStore(STORE);
		for (const plan of plans) planStore.put(plan);
		return () => undefined;
	});
	registerCustomEntries(products, true);
	// 다른 탭이 목록을 다시 읽도록 배치도마다 알립니다.
	for (const plan of plans) {
		registerCustomEntries(plan.customEntries);
		announcePlanChange({ type: 'saved', id: plan.id, updatedAt: plan.updatedAt });
	}
	if (products.length > 0) announcePlanChange({ type: 'products' });
}

/** 배치도 하나를 지우고 다른 탭에 알립니다. */
export async function deletePlan(id: string): Promise<void> {
	await run('readwrite', (store) => store.delete(id));
	announcePlanChange({ type: 'deleted', id });
}
