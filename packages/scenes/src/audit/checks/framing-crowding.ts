/**
 * F2 — subject crop, and F4 — cue crowding. Both run per viewport on the
 * incomplete checkpoints, next to F1.
 *
 * F2: the subject of a step is every enabled cue object plus its visible
 * Object3D destination. Their solid meshes are projected with the real camera;
 * when more than 2 % of their vertices fall outside the canvas, or a vertex
 * overflows by more than 10 % of the canvas size, the subject is cropped.
 * Meshes marked `userData.intentionalCrop` (arms entering from the edge) are
 * ignored. Subjects larger than 1.5× the visible frame (doors, trees) are
 * reported at info level: they cannot fit by design.
 *
 * F4: the App draws at most three non-compact cues (by priority) plus compact
 * ones (scene-runtime interaction-cues.ts). Two shown, non-compact cue anchors
 * of different objects closer than 44 px (two 22 px touch radii, the
 * touch-target cap) are ambiguous to tap.
 */
import * as THREE from 'three'
import type { InteractionCue } from '@wbr/scene-runtime/interaction-cues'
import { isEffectivelyVisible, objectPath, readAuditExemption } from '../conventions'
import { makeIssue, type SceneAuditIssue, type SceneAuditViewportName } from '../report'
import { collectEnabledCues } from './cue-framing'
import { isInSubtree, round, type SolidMesh } from './solid-meshes'

export const CROP_MAX_OUTSIDE_FRACTION = 0.02
export const CROP_MAX_OVERFLOW = 0.1
export const CROWDING_MIN_PX = 44

type Viewport = { name: SceneAuditViewportName; width: number; height: number }

function cropped(object: THREE.Object3D): boolean {
  for (let cur: THREE.Object3D | null = object; cur; cur = cur.parent) if (cur.userData?.intentionalCrop === true) return true
  return false
}

export function auditSubjectCrop(scene: THREE.Object3D, camera: THREE.Camera, solids: readonly SolidMesh[], context: { sceneId: string; checkpoint: number; viewport: Viewport }): SceneAuditIssue[] {
  const issues: SceneAuditIssue[] = []
  const subjects = new Map<THREE.Object3D, string>()
  for (const { object, cue } of collectEnabledCues(scene)) {
    if (!isEffectivelyVisible(object)) continue
    subjects.set(object, objectPath(object))
    const destination = (cue as InteractionCue).destination
    if (destination && typeof destination !== 'function' && isEffectivelyVisible(destination)) subjects.set(destination, objectPath(destination))
  }
  const v = new THREE.Vector3()
  for (const [root, path] of subjects) {
    let own = solids.filter(s => isInSubtree(s.mesh, root) && !cropped(s.mesh))
    if (!own.length && root.parent && root.parent.parent && root.parent.parent !== scene) own = solids.filter(s => isInSubtree(s.mesh, root.parent!) && !cropped(s.mesh))
    if (!own.length) continue
    let total = 0, outside = 0, overflow = 0
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (const solid of own) {
      const p = solid.kernel.positions
      const step = Math.max(1, Math.floor(solid.kernel.triCount * 3 / 600))
      for (let i = 0; i < solid.kernel.triCount * 3; i += step) {
        v.set(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!).project(camera)
        if (![v.x, v.y, v.z].every(Number.isFinite) || v.z > 1 || v.z < -1) continue
        total++
        minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y)
        const over = Math.max(Math.abs(v.x) - 1, Math.abs(v.y) - 1, 0) / 2
        if (over > 0) { outside++; overflow = Math.max(overflow, over) }
      }
    }
    if (!total || (outside / total <= CROP_MAX_OUTSIDE_FRACTION && overflow <= CROP_MAX_OVERFLOW)) continue
    const span = Math.max((maxX - minX) / 2, (maxY - minY) / 2)
    const oversized = span > 1.5
    const code = oversized ? 'subject-larger-than-frame' : 'subject-cropped'
    const { width, height, name } = context.viewport
    const issue = makeIssue(code, context.sceneId,
      `${path}: ${((outside / total) * 100).toFixed(1)} % of its vertices fall outside the ${width}×${height} canvas (overflow up to ${(overflow * 100).toFixed(1)} % of the frame)${oversized ? '; the object is larger than the frame' : ''}`,
      { checkpoint: context.checkpoint, viewport: name, object: path, metrics: { outsidePct: round((outside / total) * 100, 1), overflowPct: round(overflow * 100, 1), frameSpan: round(span, 2) } })
    const reason = readAuditExemption(root, code)
    if (reason) issue.exemptedBy = `userData.audit: ${reason}`
    issues.push(issue)
  }
  return issues
}

export function auditCueCrowding(scene: THREE.Object3D, camera: THREE.Camera, context: { sceneId: string; checkpoint: number; viewport: Viewport }): SceneAuditIssue[] {
  const { width, height, name } = context.viewport
  const shown: { object: THREE.Object3D; cue: InteractionCue; index: number; x: number; y: number }[] = []
  for (const entry of collectEnabledCues(scene)) {
    if (!isEffectivelyVisible(entry.object)) continue
    const p = new THREE.Vector3(...(entry.cue.anchor ?? [0, 0, 0])).applyMatrix4(entry.object.matrixWorld).project(camera)
    if (![p.x, p.y, p.z].every(Number.isFinite) || Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || Math.abs(p.z) > 1) continue
    shown.push({ ...entry, x: (p.x + 1) * width / 2, y: (1 - p.y) * height / 2 })
  }
  // Same selection as the runtime cue layer: top three non-compact cues by priority.
  const selected = shown.filter(e => !e.cue.compact).sort((a, b) => (b.cue.priority ?? 0) - (a.cue.priority ?? 0)).slice(0, 3)
  const issues: SceneAuditIssue[] = []
  for (let i = 0; i < selected.length; i++) {
    for (let j = i + 1; j < selected.length; j++) {
      const a = selected[i]!, b = selected[j]!
      if (a.object === b.object) continue
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (d >= CROWDING_MIN_PX) continue
      const pa = objectPath(a.object), pb = objectPath(b.object)
      const issue = makeIssue('cue-crowding', context.sceneId,
        `${pa} cue#${a.index} and ${pb} cue#${b.index} are ${d.toFixed(1)} px apart on the ${width}×${height} canvas (< ${CROWDING_MIN_PX} px, two touch radii)`,
        { checkpoint: context.checkpoint, viewport: name, object: pa, metrics: { other: pb, distancePx: round(d, 1) } })
      const reason = readAuditExemption(a.object, 'cue-crowding') ?? readAuditExemption(b.object, 'cue-crowding')
      if (reason) issue.exemptedBy = `userData.audit: ${reason}`
      issues.push(issue)
    }
  }
  return issues
}
