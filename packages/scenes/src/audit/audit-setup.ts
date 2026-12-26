/**
 * Vitest setup for `vitest.audit.config.ts` only (never the normal test run).
 *
 * Mirrors the mocks in ritual-stands-grounding.test.ts so every procedural
 * scene can be created in jsdom:
 *  - THREE.WebGLRenderer becomes a stub without `getContext`/`capabilities`,
 *    which keeps renderer-pool on its non-pooled path exactly as in that test;
 *  - createDebugRenderStyle (called by 157/157 scenes) records the scene and
 *    camera it is given instead of mounting the shared cozy environment,
 *    post-processing and cue presentation;
 *  - the 2D canvas context is a no-op recorder.
 * Shaders are never compiled and canvas textures stay blank, so audits built
 * on this harness can only judge geometry, transforms and projections.
 */
import { afterEach, beforeEach, vi } from 'vitest'
import type * as THREE from 'three'

export type SceneAuditCaptureEntry = {
  scene: THREE.Scene
  camera: THREE.Camera
  /** Calls to the render style's render() / dispose(); used by the lifecycle check (D). */
  renders: number
  disposeCalls: number
}

declare global {
  // eslint-disable-next-line no-var
  var __sceneAuditCaptures: SceneAuditCaptureEntry[] | undefined
}

vi.mock('three', async original => {
  const actual = await original<typeof import('three')>()
  class WebGLRenderer {
    domElement: HTMLCanvasElement
    shadowMap = { enabled: false, type: 0 }
    toneMapping = 0
    toneMappingExposure = 1
    outputColorSpace = ''
    private width = 1
    private height = 1
    private pixelRatio = 1
    constructor(options?: { canvas?: HTMLCanvasElement }) {
      this.domElement = options?.canvas ?? document.createElement('canvas')
    }
    setSize(width: number, height: number) { this.width = width; this.height = height }
    getSize(target: THREE.Vector2) { return target.set(this.width, this.height) }
    setPixelRatio(ratio: number) { this.pixelRatio = ratio }
    getPixelRatio() { return this.pixelRatio }
    setClearColor() {}
    render() {}
    dispose() {}
    forceContextLoss() {}
  }
  return { ...actual, WebGLRenderer }
})

// All 157 scenes import only `createDebugRenderStyle` from this module.
vi.mock('@wbr/scene-runtime/debug-render-style', () => {
  return {
    createDebugRenderStyle(_renderer: unknown, scene: THREE.Scene, camera: THREE.Camera) {
      const entry: SceneAuditCaptureEntry = { scene, camera, renders: 0, disposeCalls: 0 }
      globalThis.__sceneAuditCaptures?.push(entry)
      return {
        setStyle() {},
        resize() {},
        dispose() { entry.disposeCalls++ },
        render() {
          entry.renders++
          scene.updateMatrixWorld(true)
          camera.updateMatrixWorld(true)
        },
      }
    },
  }
})

function createMock2dContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop() {} }
  const noop = () => {}
  return {
    fillStyle: '#000', strokeStyle: '#000', font: '16px sans-serif', textAlign: 'left', textBaseline: 'alphabetic',
    lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1, globalCompositeOperation: 'source-over',
    shadowColor: 'transparent', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, filter: 'none',
    imageSmoothingEnabled: true,
    clearRect: noop, fillRect: noop, strokeRect: noop, fillText: noop, strokeText: noop,
    save: noop, restore: noop, translate: noop, rotate: noop, scale: noop, transform: noop,
    setTransform: noop, resetTransform: noop, beginPath: noop, closePath: noop, moveTo: noop,
    lineTo: noop, quadraticCurveTo: noop, bezierCurveTo: noop, arc: noop, arcTo: noop,
    ellipse: noop, rect: noop, roundRect: noop, clip: noop, fill: noop, stroke: noop,
    setLineDash: noop, getLineDash: () => [], drawImage: noop,
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
    createConicGradient: () => gradient, createPattern: () => null,
    isPointInPath: () => false, isPointInStroke: () => false,
    measureText(text: string) {
      const width = Array.from(text).length * 20
      return { width, actualBoundingBoxAscent: 16, actualBoundingBoxDescent: 4, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width }
    },
    getImageData(_x: number, _y: number, w: number, h: number) {
      return { data: new Uint8ClampedArray(Math.max(1, w) * Math.max(1, h) * 4), width: w, height: h }
    },
    createImageData(w: number, h: number) {
      return { data: new Uint8ClampedArray(Math.max(1, w) * Math.max(1, h) * 4), width: w, height: h }
    },
    putImageData: noop,
  } as unknown as CanvasRenderingContext2D
}

beforeEach(() => {
  const context = createMock2dContext()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    ((kind: string) => (kind === '2d' ? context : null)) as HTMLCanvasElement['getContext'],
  )
})

afterEach(() => {
  document.body.replaceChildren()
  globalThis.__sceneAuditCaptures = undefined
  vi.restoreAllMocks()
})
