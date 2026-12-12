import { afterEach, expect, it, vi } from 'vitest'

const key = 'cyber-bless:interaction-variant'

function loadVariant() {
  vi.resetModules()
  return import('./interaction-variant')
}

function browser(search = '') {
  const storage = new Map<string, string>()
  const location = new URL('https://example.test/scene-review' + search)
  vi.stubGlobal('window', {
    location,
    history: { replaceState: (_state: unknown, _title: string, url: URL) => { location.href = url.href } },
    localStorage: {
      getItem: (name: string) => storage.get(name) ?? null,
      setItem: (name: string, value: string) => storage.set(name, value),
    },
  })
  return storage
}

afterEach(() => { vi.unstubAllGlobals() })

it('defaults to A and restores an explicit selection on reload', async () => {
  const storage = browser()
  const variant = await loadVariant()
  expect(variant.interactionVariant()).toBe('A')
  expect(variant.isInteractionB()).toBe(false)
  variant.setInteractionVariant('B')
  expect(storage.get(key)).toBe('B')
  expect((await loadVariant()).isInteractionB()).toBe(true)
})

it('falls back to A for invalid stored and runtime values', async () => {
  const storage = browser()
  storage.set(key, 'invalid')
  const variant = await loadVariant()
  expect(variant.interactionVariant()).toBe('A')
  variant.setInteractionVariant('B')
  // @ts-expect-error Unchecked JavaScript callers can pass an invalid value.
  variant.setInteractionVariant('invalid')
  expect(variant.interactionVariant()).toBe('A')
  expect(storage.get(key)).toBe('A')
})

it('uses a query override without changing the saved choice until explicitly switched', async () => {
  const storage = browser('?scene=crane&interaction=B#review')
  storage.set(key, 'A')
  const variant = await loadVariant()
  expect(variant.interactionVariant()).toBe('B')
  expect(storage.get(key)).toBe('A')
  variant.setInteractionVariant('A')
  expect(window.location.search).toBe('?scene=crane&interaction=A')
  expect(window.location.hash).toBe('#review')
  expect((await loadVariant()).interactionVariant()).toBe('A')
})

it('keeps a working in-memory subscription when storage is blocked', async () => {
  vi.stubGlobal('window', {
    location: new URL('https://example.test'),
    get localStorage() { throw new Error('Blocked') },
  })
  const variant = await loadVariant()
  const listener = vi.fn()
  const unsubscribe = variant.subscribeInteractionVariant(listener)
  expect(variant.interactionVariant()).toBe('A')
  variant.setInteractionVariant('B')
  variant.setInteractionVariant('B')
  expect(variant.isInteractionB()).toBe(true)
  unsubscribe()
  variant.setInteractionVariant('A')
  expect(listener.mock.calls).toEqual([['B']])
})

it('works without a browser', async () => {
  const variant = await loadVariant()
  expect(variant.interactionVariant()).toBe('A')
  variant.setInteractionVariant('B')
  expect(variant.isInteractionB()).toBe(true)
})
