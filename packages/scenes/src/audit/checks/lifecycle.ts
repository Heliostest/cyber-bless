/**
 * D — lifecycle and resource release. Mounts a scene twice at the same
 * checkpoint (A, then B) and drives B's lifecycle directly:
 *
 *  - dispose() must not throw; a second dispose() and an update() after
 *    dispose must not throw either, and must not render;
 *  - the render style handed to createDebugRenderStyle must be disposed;
 *  - every geometry, material and texture reachable from B's scene graph
 *    must be disposed, unless the same object was also used by mount A
 *    (a module-level cache shared across mounts is intentional reuse);
 *  - window/document listeners added during B must be removed;
 *  - no animation frame or timer may be scheduled by scene code after
 *    dispose (a loop still running); timers left pending from before
 *    dispose are listed at info level.
 *
 * Disposal is observed through three's own 'dispose' events, so no
 * prototype is patched. Listener and timer wrappers are installed only for
 * the duration of mount B and attribute calls to scene code by stack frame.
 */
import * as THREE from 'three'
import { mountSceneSnapshot, PRIMARY_VIEWPORT, type SceneSnapshot } from '../capture'
import { objectPath } from '../conventions'
import { makeIssue, type SceneAuditIssue } from '../report'

/** Real time to wait after dispose for loops that are still scheduled. */
export const LIFECYCLE_SETTLE_MS = 80

type ResourceKind = 'geometry' | 'material' | 'texture'
type Resource = THREE.EventDispatcher<{ dispose: object }> & { uuid?: string; name?: string }

export type LifecycleStats = { resourcesTracked: number; sharedAcrossMounts: number; listenersRemaining: number; timersTracked: number }

function collectResources(scene: THREE.Scene): Map<Resource, { kind: ResourceKind; label: string }> {
  const found = new Map<Resource, { kind: ResourceKind; label: string }>()
  const add = (resource: unknown, kind: ResourceKind, label: string) => {
    if (resource && typeof (resource as Resource).addEventListener === 'function' && !found.has(resource as Resource)) found.set(resource as Resource, { kind, label })
  }
  const addTextures = (owner: Record<string, unknown>, label: string) => {
    for (const [key, value] of Object.entries(owner)) {
      if ((value as THREE.Texture | undefined)?.isTexture) add(value, 'texture', `${label}.${key}`)
    }
    const uniforms = (owner as { uniforms?: Record<string, { value?: unknown }> }).uniforms
    if (uniforms && typeof uniforms === 'object') {
      for (const [key, uniform] of Object.entries(uniforms)) {
        const value = uniform?.value
        if ((value as THREE.Texture | undefined)?.isTexture) add(value, 'texture', `${label}.uniforms.${key}`)
        else if (Array.isArray(value)) value.forEach((v, i) => { if ((v as THREE.Texture | undefined)?.isTexture) add(v, 'texture', `${label}.uniforms.${key}[${i}]`) })
      }
    }
  }
  if ((scene.background as THREE.Texture | null)?.isTexture) add(scene.background, 'texture', 'scene.background')
  if ((scene.environment as THREE.Texture | null)?.isTexture) add(scene.environment, 'texture', 'scene.environment')
  scene.traverse(object => {
    const drawable = object as THREE.Mesh
    if (!drawable.geometry && !drawable.material) return
    const path = objectPath(object)
    if (drawable.geometry) add(drawable.geometry, 'geometry', path)
    const materials = Array.isArray(drawable.material) ? drawable.material : [drawable.material]
    materials.forEach((material, i) => {
      if (!material) return
      const label = materials.length > 1 ? `${path}#material[${i}]` : `${path}#material`
      add(material, 'material', label)
      addTextures(material as unknown as Record<string, unknown>, label)
    })
  })
  return found
}

type TimerRecord = { kind: 'raf' | 'timeout' | 'interval'; phase: 'mount' | 'after-dispose'; fired: boolean; cleared: boolean; scene: boolean; site: string }
type ListenerRecord = { target: 'window' | 'document'; type: string; listener: unknown; capture: boolean; site: string }

/** First stack frame in repository code that is not the audit implementation itself (tests count as scene code). */
function sceneFrame(): string | undefined {
  const lines = (new Error().stack ?? '').split('\n').slice(3)
  return lines.find(line => /\/packages\//.test(line) && !/node_modules/.test(line)
    && !(/\/packages\/scenes\/src\/audit\//.test(line) && !/\.test\.ts/.test(line)))?.trim()
}

function installTracker() {
  const timers = new Map<unknown, TimerRecord>()
  const listeners: ListenerRecord[] = []
  let phase: TimerRecord['phase'] = 'mount'
  // Only calls made inside the audited scene's own call chain count: the
  // mount/dispose/update calls below and callbacks scheduled from them. A loop
  // leaked earlier (by another scene in the same process) runs outside it.
  let ownDepth = 0
  const own = <T>(run: () => T): T => { ownDepth++; try { return run() } finally { ownDepth-- } }
  const g = globalThis as unknown as Record<string, (...args: unknown[]) => unknown>
  const originals = {
    raf: g.requestAnimationFrame!, caf: g.cancelAnimationFrame!,
    st: g.setTimeout!, ct: g.clearTimeout!, si: g.setInterval!, ci: g.clearInterval!,
  }
  const wrapSchedule = (kind: TimerRecord['kind'], original: (...args: unknown[]) => unknown) => function (this: unknown, callback: unknown, ...rest: unknown[]) {
    const site = ownDepth > 0 ? sceneFrame() : undefined
    const record: TimerRecord = { kind, phase, fired: false, cleared: false, scene: Boolean(site), site: site ?? '' }
    const tracked = Boolean(site)
    const wrapped = typeof callback === 'function'
      ? function (this: unknown, ...args: unknown[]) {
        record.fired = kind !== 'interval'
        return tracked ? own(() => (callback as (...a: unknown[]) => unknown).apply(this, args)) : (callback as (...a: unknown[]) => unknown).apply(this, args)
      }
      : callback
    const handle = original.call(globalThis, wrapped, ...rest)
    timers.set(handle, record)
    return handle
  }
  const wrapCancel = (original: (...args: unknown[]) => unknown) => function (this: unknown, handle: unknown) {
    const record = timers.get(handle)
    if (record) record.cleared = true
    return original.call(globalThis, handle)
  }
  g.requestAnimationFrame = wrapSchedule('raf', originals.raf)
  g.cancelAnimationFrame = wrapCancel(originals.caf)
  g.setTimeout = wrapSchedule('timeout', originals.st)
  g.clearTimeout = wrapCancel(originals.ct)
  g.setInterval = wrapSchedule('interval', originals.si)
  g.clearInterval = wrapCancel(originals.ci)

  const targets: [ListenerRecord['target'], EventTarget][] = [['window', window], ['document', document]]
  const restore: (() => void)[] = []
  for (const [name, target] of targets) {
    const add = target.addEventListener, remove = target.removeEventListener
    // vitest's jsdom environment copies these onto the global as own properties;
    // restore the exact descriptors (or remove the shadowing ones) afterwards.
    const ownAdd = Object.getOwnPropertyDescriptor(target, 'addEventListener')
    const ownRemove = Object.getOwnPropertyDescriptor(target, 'removeEventListener')
    const captureOf = (options: unknown) => typeof options === 'boolean' ? options : Boolean((options as AddEventListenerOptions | undefined)?.capture)
    Object.defineProperty(target, 'addEventListener', {
      configurable: true, writable: true,
      value(type: string, listener: unknown, options?: unknown) {
        const opts = options as AddEventListenerOptions | undefined
        if (listener && !(typeof opts === 'object' && opts?.once)) {
          const record: ListenerRecord = { target: name, type, listener, capture: captureOf(options), site: ownDepth > 0 ? sceneFrame() ?? '' : '' }
          listeners.push(record)
          opts?.signal?.addEventListener?.('abort', () => { const i = listeners.indexOf(record); if (i >= 0) listeners.splice(i, 1) })
        }
        return add.call(target, type, listener as EventListener, options as AddEventListenerOptions)
      },
    })
    Object.defineProperty(target, 'removeEventListener', {
      configurable: true, writable: true,
      value(type: string, listener: unknown, options?: unknown) {
        const i = listeners.findIndex(r => r.target === name && r.type === type && r.listener === listener && r.capture === captureOf(options))
        if (i >= 0) listeners.splice(i, 1)
        return remove.call(target, type, listener as EventListener, options as EventListenerOptions)
      },
    })
    restore.push(() => {
      for (const [key, descriptor] of [['addEventListener', ownAdd], ['removeEventListener', ownRemove]] as const) {
        if (descriptor) Object.defineProperty(target, key, descriptor)
        else delete (target as unknown as Record<string, unknown>)[key]
      }
    })
  }
  return {
    own,
    async ownAsync<T>(run: () => Promise<T>): Promise<T> { ownDepth++; try { return await run() } finally { ownDepth-- } },
    timers,
    listeners,
    settle: (ms: number) => new Promise<void>(resolve => { originals.st.call(globalThis, resolve, ms) }),
    afterDispose() { phase = 'after-dispose' },
    uninstall() {
      g.requestAnimationFrame = originals.raf; g.cancelAnimationFrame = originals.caf
      g.setTimeout = originals.st; g.clearTimeout = originals.ct
      g.setInterval = originals.si; g.clearInterval = originals.ci
      restore.forEach(fn => fn())
    },
  }
}

const describe = (error: unknown) => (error instanceof Error ? `${error.name}: ${error.message}` : String(error))

/** What the check needs from a mounted scene; SceneSnapshot satisfies it. Injectable for unit tests. */
export type LifecycleMount = Pick<SceneSnapshot, 'scene' | 'instance' | 'capture' | 'dispose' | 'release'>
export type LifecycleMounter = (sceneId: string, checkpoint: number) => Promise<LifecycleMount>
const defaultMounter: LifecycleMounter = (sceneId, checkpoint) => mountSceneSnapshot(sceneId, checkpoint, PRIMARY_VIEWPORT)

export async function auditLifecycle(sceneId: string, checkpoint: number, stats?: LifecycleStats, mount: LifecycleMounter = defaultMounter): Promise<SceneAuditIssue[]> {
  const issues: SceneAuditIssue[] = []
  const base = { checkpoint, viewport: PRIMARY_VIEWPORT.name }
  const push = (code: Parameters<typeof makeIssue>[0], message: string, metrics?: SceneAuditIssue['metrics']) =>
    issues.push(makeIssue(code, sceneId, message, { ...base, ...(metrics ? { metrics } : {}) }))

  // Mount A: learn which resources survive across mounts (module-level caches).
  const first = await mount(sceneId, checkpoint)
  const resourcesA = new Set(collectResources(first.scene).keys())
  try { first.dispose() } catch { /* judged on mount B */ }

  const tracker = installTracker()
  let second: LifecycleMount | undefined
  try {
    second = await tracker.ownAsync(() => mount(sceneId, checkpoint))
    const resources = collectResources(second.scene)
    const disposed = new Set<Resource>()
    for (const resource of resources.keys()) resource.addEventListener('dispose', () => { disposed.add(resource) })

    try { const b = second; tracker.own(() => b.instance.dispose()) } catch (error) { push('lifecycle-dispose-throws', `dispose() threw: ${describe(error)}`) }
    tracker.afterDispose()
    if (second.capture.disposeCalls === 0) push('lifecycle-style-not-disposed', 'dispose() did not dispose the render style returned by createDebugRenderStyle')
    const rendersAtDispose = second.capture.renders
    try { const b = second; tracker.own(() => b.instance.update(0.016)) } catch (error) { push('lifecycle-update-after-dispose-throws', `update() after dispose threw: ${describe(error)}`) }
    if (second.capture.renders > rendersAtDispose) push('lifecycle-render-after-dispose', `update() after dispose still rendered ${second.capture.renders - rendersAtDispose} frame(s)`)
    try { const b = second; tracker.own(() => b.instance.dispose()) } catch (error) { push('lifecycle-double-dispose-throws', `a second dispose() threw: ${describe(error)}`) }
    await tracker.settle(LIFECYCLE_SETTLE_MS)

    const leaks: Record<ResourceKind, string[]> = { geometry: [], material: [], texture: [] }
    let shared = 0
    for (const [resource, info] of resources) {
      if (resourcesA.has(resource)) { shared++; continue }
      if (!disposed.has(resource)) leaks[info.kind].push(info.label)
    }
    const leakCount = leaks.geometry.length + leaks.material.length + leaks.texture.length
    if (leakCount) {
      const sample = [...leaks.texture, ...leaks.material, ...leaks.geometry].slice(0, 6)
      push('lifecycle-resource-leak',
        `${leakCount} resource(s) created by this mount were not disposed (geometries ${leaks.geometry.length}, materials ${leaks.material.length}, textures ${leaks.texture.length}); e.g. ${sample.join(', ')}`,
        { geometries: leaks.geometry.length, materials: leaks.material.length, textures: leaks.texture.length, sample: sample.join(' | ') })
    }

    const leftover = tracker.listeners.filter(record => record.site)
    if (leftover.length) {
      const kinds = [...new Set(leftover.map(r => `${r.target}:${r.type}`))]
      push('lifecycle-listener-leak', `${leftover.length} window/document listener(s) added by scene code were not removed: ${kinds.join(', ')}`,
        { count: leftover.length, types: kinds.join(','), site: leftover[0]!.site.slice(0, 200) })
    }
    const records = [...tracker.timers.values()].filter(record => record.scene)
    const late = records.filter(record => record.phase === 'after-dispose')
    if (late.length) {
      push('lifecycle-frame-after-dispose', `scene code scheduled ${late.length} frame/timer callback(s) after dispose (${[...new Set(late.map(r => r.kind))].join(', ')}); a loop is still running`,
        { count: late.length, site: late[0]!.site.slice(0, 200) })
    }
    const pending = records.filter(record => record.phase === 'mount' && !record.fired && !record.cleared)
    if (pending.length) {
      push('lifecycle-timer-pending', `${pending.length} frame/timer callback(s) scheduled before dispose were neither run nor cancelled by dispose (${[...new Set(pending.map(r => r.kind))].join(', ')})`,
        { count: pending.length, site: pending[0]!.site.slice(0, 200) })
    }
    if (stats) {
      stats.resourcesTracked += resources.size
      stats.sharedAcrossMounts += shared
      stats.listenersRemaining += leftover.length
      stats.timersTracked += records.length
    }
  } finally {
    tracker.uninstall()
    second?.release()
  }
  return issues
}
