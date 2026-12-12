import { isInteractionB } from '@wbr/shared/interaction-variant'
import { bindSceneText, captureSceneText, sceneCopy, sceneTextSource } from './scene-localization'
const READY = '可以松手，轻轻落稳。'

/** Own only the ready hint. A later scene sync must win over stale restoration. */
export function createDropFeedback(hint: HTMLElement, safe: (text: string) => unknown) {
  let ready = false, restore = () => {}, disposed = false
  let revision = 0
  safe(READY)
  const clear = () => {
    revision++
    if (ready && sceneTextSource(hint) === READY && hint.textContent === sceneCopy(READY)) restore()
    ready = false; delete hint.dataset.dropReady
  }
  return {
    setReady(next: boolean) {
      if (disposed) return
      if (!next) { clear(); return }
      if (isInteractionB()) {
        if (ready) return
        ready = true
        const current = ++revision, text = hint.textContent
        // Automatic arrivals clear synchronously. Only a real release gate
        // should publish the release instruction to the live region.
        hint.dispatchEvent(new Event('scene:drop-ready', { bubbles: true }))
        queueMicrotask(() => {
          if (disposed || revision !== current || hint.textContent !== text) return
          restore = captureSceneText(hint)
          hint.dataset.dropReady = 'true'; bindSceneText(hint, READY)
        })
        return
      }
      if (!ready) restore = captureSceneText(hint)
      ready = true; hint.dataset.dropReady = 'true'; bindSceneText(hint, READY)
    },
    clear,
    dispose() { clear(); disposed = true },
  }
}
