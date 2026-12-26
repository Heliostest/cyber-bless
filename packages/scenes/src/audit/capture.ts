/**
 * Checkpoint snapshot harness: mounts a procedural scene at a restored
 * `initialProgress` and viewport, and returns the THREE.Scene and camera that
 * the scene handed to createDebugRenderStyle.
 *
 * Requires `audit-setup.ts` (vitest.audit.config.ts) or equivalent mocks; on
 * its own it would try to create a real WebGL renderer.
 *
 * What a snapshot is: the pose produced by the scene's own restore path
 * (`initialProgress`) with reduced motion, after `start()` and two updates.
 * It is not the pose reached mid-gesture or through live physics.
 */
import type * as THREE from 'three'
import * as Gestures from '@wbr/gestures'
import * as Shared from '@wbr/shared'
import type { SceneInstance } from '../contract'
import { loadScene } from '../registry'
import type { SceneAuditViewportName } from './report'

export type SceneAuditViewport = { name: SceneAuditViewportName; width: number; height: number }

/**
 * Canvas sizes used by existing jsdom scene tests: 320×408 (spatial-placement
 * short layout), 390×560 (grounding sweep) and 1280×600 (close-inspection
 * desktop). The real App sizes come from CSS and are only measured by the
 * browser stage audit; these are representative portrait, phone and wide
 * aspect ratios, not a claim about a particular device.
 */
export const SCENE_AUDIT_VIEWPORTS: Record<SceneAuditViewportName, SceneAuditViewport> = {
  short: { name: 'short', width: 320, height: 408 },
  phone: { name: 'phone', width: 390, height: 560 },
  desktop: { name: 'desktop', width: 1280, height: 600 },
}

export const PRIMARY_VIEWPORT = SCENE_AUDIT_VIEWPORTS.phone

export type SceneSnapshot = {
  sceneId: string
  checkpoint: number
  viewport: SceneAuditViewport
  scene: THREE.Scene
  camera: THREE.Camera
  canvas: HTMLCanvasElement
  /** createDebugRenderStyle calls during this mount; the last one is used. */
  captures: number
  /** onProgress values the scene emitted while restoring (normally none). */
  progressDuringMount: number[]
  /** The live scene instance (lifecycle check drives dispose itself). */
  instance: SceneInstance
  /** Render-style stub counters for the captured scene. */
  capture: NonNullable<typeof globalThis.__sceneAuditCaptures>[number]
  /** Full cleanup: instance.dispose() and host removal. */
  dispose(): void
  /** Host removal only, for callers that already disposed the instance. */
  release(): void
}

export class SceneMountError extends Error {
  constructor(readonly code: 'harness-mount-failed' | 'harness-no-scene-captured', message: string) {
    super(message)
  }
}

export async function mountSceneSnapshot(
  sceneId: string,
  checkpoint: number,
  viewport: SceneAuditViewport = PRIMARY_VIEWPORT,
): Promise<SceneSnapshot> {
  const captures: NonNullable<typeof globalThis.__sceneAuditCaptures> = []
  globalThis.__sceneAuditCaptures = captures

  const host = document.createElement('div')
  const canvas = document.createElement('canvas')
  const overlay = document.createElement('div')
  overlay.className = 'scene-overlay-host'
  host.append(canvas, overlay)
  document.body.append(host)
  const { width, height } = viewport
  Object.defineProperties(canvas, { clientWidth: { value: width }, clientHeight: { value: height } })
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, x: 0, y: 0, width, height, right: width, bottom: height, toJSON() {} }) as DOMRect

  const progressDuringMount: number[] = []
  let instance: SceneInstance | undefined
  const release = () => {
    host.remove()
    if (globalThis.__sceneAuditCaptures === captures) globalThis.__sceneAuditCaptures = undefined
  }
  const cleanup = () => {
    try { instance?.dispose() } finally { release() }
  }
  try {
    const module = await loadScene(sceneId)
    instance = module.create({
      canvas,
      overlay,
      gestures: Gestures,
      shared: Shared,
      sceneId,
      initialProgress: checkpoint,
      isActive: () => true,
      isReducedMotion: () => true,
      isSoundEnabled: () => false,
      haptic: () => {},
      onProgress: progress => { progressDuringMount.push(progress) },
    })
    instance.start()
    instance.update(0)
    instance.update(0.025)
  } catch (error) {
    try { cleanup() } catch { /* report the original failure */ }
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    throw new SceneMountError('harness-mount-failed', `${sceneId}@${checkpoint} (${viewport.name}) failed to mount: ${message}`)
  }

  const last = captures.at(-1)
  if (!last) {
    cleanup()
    throw new SceneMountError('harness-no-scene-captured', `${sceneId}@${checkpoint} (${viewport.name}) never called createDebugRenderStyle`)
  }
  last.scene.updateMatrixWorld(true)
  last.camera.updateMatrixWorld(true)
  return {
    sceneId,
    checkpoint,
    viewport,
    scene: last.scene,
    camera: last.camera,
    canvas,
    captures: captures.length,
    progressDuringMount,
    instance: instance!,
    capture: last,
    dispose: cleanup,
    release,
  }
}
