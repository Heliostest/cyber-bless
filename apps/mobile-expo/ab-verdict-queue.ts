import type { VerdictPayload } from './ab-verdict';

const queueKey = 'cyber-bless:ab-verdict-queue:v1';
export const queueLimit = 40;
export type PendingVerdict = { id: string; payload: VerdictPayload };

type Options = {
  url?: string;
  token?: string;
  storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
  };
  fetch: (url: string, init: RequestInit) => Promise<{ ok: boolean }>;
  onCount?(count: number): void;
};

export function createVerdictQueue(options: Options) {
  const url = options.url?.trim();
  const token = options.token?.trim();
  const configured = !!url && !!token;
  const { storage, onCount } = options;

  // Serialize only storage operations. A slow retry must not block a new send.
  let writes = Promise.resolve();
  function access(edit?: (items: PendingVerdict[]) => PendingVerdict[]) {
    const result = writes.then(async () => {
      const raw = await storage.getItem(queueKey);
      const saved: PendingVerdict[] = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(saved) || saved.some(item =>
        typeof item?.id !== 'string' || item.payload?.kind !== 'cyber-bless-ab-verdict')) {
        throw Error('Invalid verdict queue');
      }
      const items = edit ? edit(saved) : saved;
      if (items !== saved) await storage.setItem(queueKey, JSON.stringify(items));
      onCount?.(items.length);
      return items;
    });
    writes = result.then(() => {}, () => {});
    return result;
  }

  async function post(payload: VerdictPayload) {
    if (!url || !token) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await options.fetch(url, {
        method: 'POST', redirect: 'error', credentials: 'omit',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: controller.signal,
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  type Result = 'sent' | 'queued' | 'unconfigured';
  const inFlight = new Map<string, Promise<Result>>();
  function deliver(item: PendingVerdict, queued: boolean): Promise<Result> {
    if (!configured) return Promise.resolve('unconfigured');
    const existing = inFlight.get(item.id);
    if (existing) return existing;
    const task = (async (): Promise<Result> => {
      // Persist before sending so a background suspension or OTA reload cannot
      // lose a submission. The envelope ID stays local, outside the POST body.
      if (!queued) await access(items =>
        [...items.filter(other => other.id !== item.id), item].slice(-queueLimit));
      if (!await post(item.payload)) return 'queued';
      await access(items => items.filter(other => other.id !== item.id));
      return 'sent';
    })().finally(() => inFlight.delete(item.id));
    inFlight.set(item.id, task);
    return task;
  }

  let retrying: Promise<{ pending: number; sent: number }> | undefined;
  function retry() {
    return retrying ??= (async () => {
      const items = await access();
      let sent = 0;
      if (configured) {
        for (const item of items) {
          if (await deliver(item, true) === 'sent') sent++;
        }
      }
      return { pending: sent ? (await access()).length : items.length, sent };
    })().finally(() => { retrying = undefined; });
  }

  return { configured, send: (item: PendingVerdict) => deliver(item, false), retry };
}
