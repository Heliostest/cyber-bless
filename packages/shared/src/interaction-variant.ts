export type InteractionVariant = 'A' | 'B'

const storageKey = 'cyber-bless:interaction-variant'
const listeners = new Set<(variant: InteractionVariant) => void>()
let current: InteractionVariant | undefined

function initialVariant(): InteractionVariant {
  if (typeof window === 'undefined') return 'A'
  try {
    const override = new URLSearchParams(window.location.search).get('interaction')
    return (override ?? window.localStorage.getItem(storageKey)) === 'B' ? 'B' : 'A'
  } catch {
    return 'A'
  }
}

/** Read once per page so gesture handlers can check the variant without touching storage. */
export function interactionVariant(): InteractionVariant {
  return current ??= initialVariant()
}

export function isInteractionB(): boolean {
  return interactionVariant() === 'B'
}

export function setInteractionVariant(variant: InteractionVariant): void {
  const previous = interactionVariant()
  current = variant === 'B' ? 'B' : 'A'
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(storageKey, current)
    } catch { /* Keep the in-memory selection when storage is blocked. */ }
    // Keep an explicit comparison link in sync without adding a history entry.
    try {
      const url = new URL(window.location.href)
      if (url.searchParams.has('interaction')) {
        url.searchParams.set('interaction', current)
        window.history.replaceState(window.history.state, '', url)
      }
    } catch { /* Some embedded hosts disallow history changes. */ }
  }
  if (previous !== current) {
    for (const listener of listeners) listener(current)
  }
}

export function subscribeInteractionVariant(listener: (variant: InteractionVariant) => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
