/**
 * Role inference for audit checks that need to know what an object is for
 * (support, floating, held …) before scenes carry `userData.audit` tags.
 *
 * Order (first match wins, nearest ancestor first within each rule):
 *  1. explicit `userData.audit.role`                       → source 'tag'
 *  2. legacy `userData.effect === true`                     → 'effect' / 'effect-flag'
 *  3. materials that never write solid depth                → 'effect' / 'material'
 *     (ShadowMaterial, hidden material, colorWrite off, BackSide-only outline
 *     shells, transparent with depthWrite off or opacity ≤ 0.05 — contact
 *     shadows, glows, halos)
 *  4. shared stylized water: surface → 'support' (anchored), caustic bed → 'effect'
 *  5. `userData.intentionalCrop` (arms entering from the frame edge) → 'held' (anchored)
 *  6. name tokens: held/hands/arms/fingers/sleeves/chibi figures → 'held' (anchored);
 *     furniture/table/stand/pedestal/cradle/rack/shelf/altar → 'support'
 *  7. otherwise 'solid'
 *
 * "Anchored" means the object is attached to something outside the audited
 * scene graph (hand, frame edge, water plane, explicit hanging/floating tag)
 * and therefore counts as supported by itself. Inferred roles are only
 * defaults: they never mask non-finite data and are listed in the report so
 * that wrong guesses can be corrected with an explicit tag.
 */
import * as THREE from 'three'
import type { SceneAuditRole } from './conventions'

export type InferredRole = {
  role: SceneAuditRole | 'solid'
  source: 'tag' | 'effect-flag' | 'material' | 'water' | 'crop' | 'name' | 'default'
  anchored: boolean
}

const ANCHORED_TAG_ROLES = new Set<SceneAuditRole>(['hanging', 'floating', 'held'])
const HELD_NAME = /(^|[-_\s])(held|hands?|arms?|forearms?|fingers?|wrists?|palms?|thumbs?|sleeves?|cuffs?|chibi|human|stylized-human)([-_\s\d]|$)/i
const SUPPORT_NAME = /(^|[-_\s])(furniture|table|tabletop|stand|pedestal|cradle|rack|shelf|altar|plinth|counter|workbench|bench)([-_\s\d]|$)/i

function materialsOf(object: THREE.Object3D): THREE.Material[] {
  const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
  return (Array.isArray(material) ? material : [material]).filter((m): m is THREE.Material => Boolean(m))
}

/** True when no material of the object writes opaque depth (it cannot support, occlude or z-fight). */
export function isNonSolidMaterial(object: THREE.Object3D): boolean {
  const materials = materialsOf(object)
  if (!materials.length) return true
  return materials.every(material => {
    const m = material as THREE.Material & { isShadowMaterial?: boolean; colorWrite?: boolean }
    if (m.isShadowMaterial || m.visible === false || m.colorWrite === false) return true
    // Inverted-hull outline shells (BackSide only, e.g. longevity-lock `*-line`) are contour lines, not solids.
    if (m.side === THREE.BackSide) return true
    if (m.transparent && (m.depthWrite === false || m.opacity <= 0.05)) return true
    if (m.userData?.waterRendering === true && m.transparent) return false
    return false
  })
}

export function inferRole(object: THREE.Object3D): InferredRole {
  for (let cur: THREE.Object3D | null = object; cur; cur = cur.parent) {
    const role = (cur.userData?.audit as { role?: SceneAuditRole } | undefined)?.role
    if (role) return { role, source: 'tag', anchored: ANCHORED_TAG_ROLES.has(role) }
    if (cur.userData?.effect === true) return { role: 'effect', source: 'effect-flag', anchored: false }
  }
  if (object.name === 'stylized-water-caustic-bed') return { role: 'effect', source: 'water', anchored: false }
  if (object.name === 'stylized-water-surface' || materialsOf(object).some(m => m.userData?.waterRendering === true)) {
    return { role: 'support', source: 'water', anchored: true }
  }
  if (isNonSolidMaterial(object)) return { role: 'effect', source: 'material', anchored: false }
  for (let cur: THREE.Object3D | null = object; cur; cur = cur.parent) {
    if (cur.userData?.intentionalCrop === true) return { role: 'held', source: 'crop', anchored: true }
  }
  for (let cur: THREE.Object3D | null = object; cur && cur.parent; cur = cur.parent) {
    if (!cur.name) continue
    if (HELD_NAME.test(cur.name)) return { role: 'held', source: 'name', anchored: true }
    if (SUPPORT_NAME.test(cur.name)) return { role: 'support', source: 'name', anchored: false }
  }
  return { role: 'solid', source: 'default', anchored: false }
}

export type RoleCounts = Record<string, number>

export function countRole(counts: RoleCounts, inferred: InferredRole) {
  const key = `${inferred.role}:${inferred.source}`
  counts[key] = (counts[key] ?? 0) + 1
}
