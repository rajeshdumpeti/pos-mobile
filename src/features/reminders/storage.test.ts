import { createAlertBook, createAlertStore, type KeyValue } from './storage';

const NOW = Date.parse('2026-06-10T14:00:00.000Z');
const iso = (ms: number) => new Date(ms).toISOString();

function memory() {
  const data = new Map<string, string>();
  const kv = {
    getItem: async (k: string) => data.get(k) ?? null,
    setItem: async (k: string, v: string) => void data.set(k, v),
    removeItem: async (k: string) => void data.delete(k),
    getAllKeys: async () => [...data.keys()],
    multiRemove: async (ks: string[]) => ks.forEach((k) => data.delete(k)),
  } as unknown as KeyValue;
  return { data, kv };
}

describe('alert store', () => {
  it('keeps item ID, start and alert time only', async () => {
    const { data, kv } = memory();
    const store = createAlertStore(kv, () => NOW);
    await store.save('a', [
      { itemId: 'i1', start: iso(NOW + 3600_000), alertAt: iso(NOW + 2700_000) },
    ]);
    const raw = [...data.values()][0]!;
    expect(Object.keys(JSON.parse(raw)[0]).sort()).toEqual(['alertAt', 'itemId', 'start']);
  });

  it('removes old entries when saving and loading', async () => {
    const { kv } = memory();
    const store = createAlertStore(kv, () => NOW);
    await store.save('a', [
      { itemId: 'old', start: iso(NOW - 1000), alertAt: iso(NOW - 2000) },
      { itemId: 'new', start: iso(NOW + 1000), alertAt: iso(NOW + 500) },
    ]);
    expect([...(await store.load('a')).keys()]).toEqual(['new']);
  });

  it('is per account and clearAll removes every account, and only ours', async () => {
    const { data, kv } = memory();
    data.set('unrelated', 'x');
    const store = createAlertStore(kv, () => NOW);
    const r = { itemId: 'i', start: iso(NOW + 1000), alertAt: iso(NOW + 500) };
    await store.save('a', [r]);
    await store.save('b', [r]);
    expect((await store.load('a')).size).toBe(1);
    await store.clearAll();
    expect((await store.load('a')).size).toBe(0);
    expect((await store.load('b')).size).toBe(0);
    expect(data.get('unrelated')).toBe('x');
  });

  it('treats unreadable storage as empty and never throws', async () => {
    const { kv } = memory();
    const broken = { ...kv, getItem: async () => 'not json{' } as KeyValue;
    expect((await createAlertStore(broken, () => NOW).load('a')).size).toBe(0);
    const failing = {
      ...kv,
      setItem: async () => {
        throw new Error('disk');
      },
    } as KeyValue;
    await expect(
      createAlertStore(failing, () => NOW).save('a', [
        { itemId: 'i', start: iso(NOW + 5), alertAt: iso(NOW) },
      ]),
    ).resolves.toBeUndefined();
  });

  it('a book writes the whole snapshot each time', async () => {
    const { kv } = memory();
    const store = createAlertStore(kv, () => NOW);
    const book = createAlertBook(store, 'a');
    await Promise.all([
      book.set({ itemId: '1', start: iso(NOW + 1000), alertAt: iso(NOW + 1) }),
      book.set({ itemId: '2', start: iso(NOW + 1000), alertAt: iso(NOW + 2) }),
    ]);
    expect([...(await store.load('a')).keys()].sort()).toEqual(['1', '2']);
    expect(book.get('1')?.alertAt).toBe(iso(NOW + 1));
  });
});
