import { describe, expect, it, vi } from 'vitest';
import { buildVerdict, recordTrial } from './ab-verdict';
import { createVerdictQueue, queueLimit, type PendingVerdict } from './ab-verdict-queue';

const config = { url: 'https://example.invalid/hook', token: 'fake-test-only' };
const payload = buildVerdict({
  ...recordTrial(undefined, 'crane', 'A'), sceneTitle: 'Crane', verdict: 'same', note: 'OK',
}, { platform: 'android', appVersion: '1.0', osVersion: '35', buildNumber: '12' });
const item = { id: 'first', payload };
function fixture() {
  let raw: string | null = null;
  const storage = {
    getItem: vi.fn(async () => raw),
    setItem: vi.fn(async (_: string, value: string) => { raw = value; }),
  };
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: false }));
  const create = (overrides = {}) => createVerdictQueue({ ...config, storage, fetch, ...overrides });
  const items = (): PendingVerdict[] => JSON.parse(raw ?? '[]');
  return { queue: create(), fetch, items, storage, create };
}

describe('native verdict delivery', () => {
  it('persists a failed POST and retries the original JSON after reopening', async () => {
    const { queue, fetch, items, create } = fixture();
    expect(await queue.send(item)).toBe('queued');
    expect(items()).toEqual([item]);
    expect(JSON.stringify(items())).not.toContain(config.token);
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(config.url);
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization === 'Bearer ' + config.token).toBe(true);
    expect(headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual(payload);
    fetch.mockResolvedValueOnce({ ok: true });
    expect(await create().retry()).toEqual({ sent: 1, pending: 0 });
    expect(items()).toEqual([]);
    expect(fetch.mock.calls[1][1].body).toBe(init.body);
  });

  it('handles thrown requests and removes only successful retries', async () => {
    const { queue, fetch, items } = fixture();
    fetch.mockRejectedValueOnce(Error('offline'));
    expect(await queue.send(item)).toBe('queued');
    await queue.send({ ...item, id: 'second' });
    fetch.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true });
    expect(await queue.retry()).toEqual({ sent: 1, pending: 1 });
    expect(items()).toEqual([item]);
  });

  it('deduplicates IDs and concurrent sends and keeps the newest items within the cap', async () => {
    const { queue, fetch, items } = fixture();
    await Promise.all([queue.send(item), queue.send(item)]);
    expect(fetch).toHaveBeenCalledTimes(1);
    await queue.send(item);
    expect(items()).toEqual([item]);
    await Promise.all(Array.from({ length: queueLimit + 1 }, (_, i) => queue.send({ id: String(i), payload })));
    expect(items()).toHaveLength(queueLimit);
    expect(items()[0].id).toBe('1');
    expect(items().at(-1)?.id).toBe(String(queueLimit));
  });

  it('coalesces overlapping retries without losing a submission made during the retry', async () => {
    const { queue, fetch, items } = fixture();
    await queue.send(item);
    let finish!: (result: { ok: boolean }) => void;
    fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    const retry = queue.retry();
    expect(queue.retry()).toBe(retry);
    await vi.waitFor(() => expect(finish).toBeDefined());
    await queue.send({ id: 'new', payload });
    finish({ ok: true });
    await retry;
    expect(items().map(entry => entry.id)).toEqual(['new']);
  });

  it.each([{ url: undefined }, { url: '  ' }, { token: undefined }, { token: '' }, { token: '  ' }])(
    'disables send and leaves the queue intact without both configuration values (%j)', async missing => {
      const { queue, create, fetch, items } = fixture();
      await queue.send(item);
      fetch.mockClear();
      const unconfigured = create(missing);
      expect(unconfigured.configured).toBe(false);
      expect(await unconfigured.send({ id: 'second', payload })).toBe('unconfigured');
      expect(await unconfigured.retry()).toEqual({ pending: 1, sent: 0 });
      expect(items()).toEqual([item]);
      expect(fetch).not.toHaveBeenCalled();
    });

  it('surfaces storage failures without claiming a durable save or poisoning later writes', async () => {
    const { queue, storage, fetch } = fixture();
    storage.setItem.mockRejectedValueOnce(Error('disk full'));
    await expect(queue.send(item)).rejects.toThrow('disk full');
    expect(fetch).not.toHaveBeenCalled();
    expect(await queue.send(item)).toBe('queued');
  });
});
