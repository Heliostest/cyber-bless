/**
 * F1 — interaction cue framing. Every procedural scene registers its tap/drag/
 * rotate cues with `addInteractionCue` (scene-runtime/src/interaction-cues.ts).
 * At runtime the cue layer silently drops any enabled cue whose anchor
 * projects outside the canvas (|NDC| > 1), and draws no target marker for an
 * off-screen destination. This check repeats that projection with the
 * scene's real perspective camera at a restored checkpoint and viewport, so a
 * player-facing step that loses its guidance is reported instead of skipped.
 */
import * as THREE from 'three'
import type { InteractionCue } from '@wbr/scene-runtime/interaction-cues'
import { isEffectivelyVisible, objectPath, readAuditExemption } from '../conventions'
import { makeIssue, type SceneAuditCode, type SceneAuditIssue, type SceneAuditViewportName } from '../report'

/** Cue markers are 48 px boxes centred on the anchor; within 12 px of an edge half the ring is clipped. */
export const CUE_EDGE_MARGIN_PX = 12
/** Same tolerance the browser stage audit uses for camera/canvas aspect. */
export const CAMERA_ASPECT_TOLERANCE = 0.012

export type CueFramingContext = {
  sceneId: string
  checkpoint: number
  /** True at the completed checkpoint, where no cue is expected. */
  completed: boolean
  viewport: { name: SceneAuditViewportName; width: number; height: number }
}

type Projected = { ndc: THREE.Vector3; x: number; y: number; finite: boolean; inside: boolean }

function project(world: THREE.Vector3, camera: THREE.Camera, width: number, height: number): Projected {
  const ndc = world.clone().project(camera)
  const finite = [ndc.x, ndc.y, ndc.z].every(Number.isFinite)
  const inside = finite && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && Math.abs(ndc.z) <= 1
  return { ndc, x: (ndc.x + 1) * width / 2, y: (1 - ndc.y) * height / 2, finite, inside }
}

const round = (value: number, digits = 3) => Number(value.toFixed(digits))

export function collectEnabledCues(scene: THREE.Object3D) {
  const cues: { object: THREE.Object3D; cue: InteractionCue; index: number }[] = []
  scene.traverse(object => {
    const list = object.userData?.interactionCues as InteractionCue[] | undefined
    if (!Array.isArray(list)) return
    list.forEach((cue, index) => {
      let enabled = false
      try { enabled = Boolean(cue.enabled()) } catch { enabled = false }
      if (enabled) cues.push({ object, cue, index })
    })
  })
  return cues
}

export function auditCueFraming(scene: THREE.Object3D, camera: THREE.Camera, context: CueFramingContext): SceneAuditIssue[] {
  const issues: SceneAuditIssue[] = []
  const { width, height, name: viewport } = context.viewport
  const base = { checkpoint: context.checkpoint, viewport }

  const perspective = camera as THREE.PerspectiveCamera
  if (perspective.isPerspectiveCamera && Math.abs(perspective.aspect - width / height) > CAMERA_ASPECT_TOLERANCE) {
    issues.push(makeIssue('harness-camera-aspect', context.sceneId,
      `camera aspect ${perspective.aspect.toFixed(3)} does not match the ${width}×${height} canvas (${(width / height).toFixed(3)}); cue projections may not match the App`,
      { ...base, metrics: { cameraAspect: round(perspective.aspect), canvasAspect: round(width / height) } }))
  }

  const cues = collectEnabledCues(scene)
  if (!cues.length && !context.completed) {
    issues.push(makeIssue('cue-missing-at-checkpoint', context.sceneId,
      `no enabled interaction cue at checkpoint ${context.checkpoint} (${viewport}); the step may rely on buttons, close inspection or wish writing`, base))
  }

  for (const { object, cue, index } of cues) {
    const path = objectPath(object)
    const label = `${path} cue#${index} (${cue.kind}${cue.label ? ` "${cue.label}"` : ''})`
    const push = (code: SceneAuditCode, message: string, metrics?: SceneAuditIssue['metrics']) => {
      const issue = makeIssue(code, context.sceneId, `${label}: ${message}`, { ...base, object: path, ...(metrics ? { metrics } : {}) })
      const reason = readAuditExemption(object, code)
      if (reason) issue.exemptedBy = `userData.audit: ${reason}`
      issues.push(issue)
    }

    if (!isEffectivelyVisible(object)) {
      push('cue-on-hidden-object', 'is enabled on a hidden object, so the App never shows it')
      continue
    }

    const source = project(new THREE.Vector3(...(cue.anchor ?? [0, 0, 0])).applyMatrix4(object.matrixWorld), camera, width, height)
    if (!source.finite) push('cue-anchor-nonfinite', 'anchor projects to NaN/Infinity')
    else if (!source.inside) {
      push('cue-source-offscreen', `anchor projects outside the ${width}×${height} canvas at (${source.x.toFixed(1)}, ${source.y.toFixed(1)}) px; the App drops this cue`,
        { ndcX: round(source.ndc.x), ndcY: round(source.ndc.y), ndcZ: round(source.ndc.z), px: round(source.x, 1), py: round(source.y, 1) })
    } else {
      const edge = Math.min(source.x, width - source.x, source.y, height - source.y)
      if (edge < CUE_EDGE_MARGIN_PX) {
        push('cue-source-near-edge', `anchor is ${edge.toFixed(1)} px from the canvas edge (< ${CUE_EDGE_MARGIN_PX} px), so its marker is clipped`,
          { edgePx: round(edge, 1), px: round(source.x, 1), py: round(source.y, 1) })
      }
    }

    const destination = cue.destination
    if (!destination) continue
    let target: THREE.Vector3 | undefined
    if (typeof destination === 'function') {
      try { target = destination() } catch (error) {
        push('cue-anchor-nonfinite', `destination() threw: ${error instanceof Error ? error.message : String(error)}`)
        continue
      }
    } else if (isEffectivelyVisible(destination)) target = destination.getWorldPosition(new THREE.Vector3())
    // A hidden destination object is not drawn by the App either; not judged here.
    if (!target) continue
    const goal = project(target, camera, width, height)
    if (!goal.finite) push('cue-anchor-nonfinite', 'destination projects to NaN/Infinity')
    else if (!goal.inside) {
      push('cue-destination-offscreen', `destination projects outside the ${width}×${height} canvas at (${goal.x.toFixed(1)}, ${goal.y.toFixed(1)}) px; no target marker is drawn`,
        { ndcX: round(goal.ndc.x), ndcY: round(goal.ndc.y), ndcZ: round(goal.ndc.z), px: round(goal.x, 1), py: round(goal.y, 1) })
    }
  }
  return issues
}
