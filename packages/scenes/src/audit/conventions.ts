/**
 * Object-level conventions for scene audits: role tags, exemptions and stable
 * object paths. See docs/scene-audit.md for the authoring rules.
 *
 * Scenes are NOT required to carry tags yet. First-batch checks only read
 * `exempt`; `role` is the agreed vocabulary for the later support/floating/
 * interpenetration checks, which will infer roles until scenes are tagged.
 */
import type * as THREE from 'three'
import { isSceneAuditCode, type SceneAuditCode, type SceneAuditIssue, type SceneAuditViewportName } from './report'

/** Geometric/interaction role of an object subtree. Never a cultural claim. */
export type SceneAuditRole =
  | 'support' // table, stand, rack or ground piece that carries other objects
  | 'subject' // the ritual object the player acts on
  | 'held' // carried by a hand or tool, not by a surface
  | 'hanging' // suspended from a string, hook or beam
  | 'floating' // rests on water or is intentionally airborne
  | 'effect' // smoke, glow, sparkle, cue presentation; never solid
  | 'decor' // non-interactive dressing

export const SCENE_AUDIT_ROLES: readonly SceneAuditRole[] = ['support', 'subject', 'held', 'hanging', 'floating', 'effect', 'decor']

/**
 * Shape of `object.userData.audit`. Tags inherit down the subtree; the nearest
 * ancestor wins per key.
 */
export type SceneAuditTag = {
  role?: SceneAuditRole
  /**
   * Issue code → short geometric/interaction reason, e.g.
   * `{ 'cue-source-near-edge': '手臂按设计从画面边缘伸入' }`.
   * Reasons must describe geometry or interaction, not tradition.
   */
  exempt?: Partial<Record<SceneAuditCode, string>>
}

function tagOf(object: THREE.Object3D): SceneAuditTag | undefined {
  const tag = object.userData?.audit
  return tag && typeof tag === 'object' ? (tag as SceneAuditTag) : undefined
}

/** Effective role: explicit `userData.audit.role`, else legacy `userData.effect`. */
export function readAuditRole(object: THREE.Object3D): SceneAuditRole | undefined {
  for (let cur: THREE.Object3D | null = object; cur; cur = cur.parent) {
    const role = tagOf(cur)?.role
    if (role) return role
    if (cur.userData?.effect === true) return 'effect'
  }
  return undefined
}

/** Nearest exemption reason for `code` on the object or its ancestors. */
export function readAuditExemption(object: THREE.Object3D, code: SceneAuditCode): string | undefined {
  for (let cur: THREE.Object3D | null = object; cur; cur = cur.parent) {
    const reason = tagOf(cur)?.exempt?.[code]
    if (typeof reason === 'string' && reason.trim()) return reason.trim()
  }
  return undefined
}

export function isEffectivelyVisible(object: THREE.Object3D): boolean {
  for (let cur: THREE.Object3D | null = object; cur; cur = cur.parent) if (!cur.visible) return false
  return true
}

/**
 * Stable path from the scene root, e.g. `incense-censer/incense-stick-foot`.
 * Unnamed nodes use `Type[i]` where i is the index among siblings of the same
 * type; named nodes that share their name with a sibling get `name[i]` among
 * those siblings (cozy-furniture repeats pin and leg names). Reports stay
 * comparable between runs of unchanged code.
 */
export function objectPath(object: THREE.Object3D): string {
  const parts: string[] = []
  for (let cur: THREE.Object3D | null = object; cur && cur.parent; cur = cur.parent) {
    const node = cur
    if (node.name) {
      const twins = node.parent!.children.filter(child => child.name === node.name)
      parts.push(twins.length > 1 ? `${node.name}[${twins.indexOf(node)}]` : node.name)
    } else {
      const siblings = node.parent!.children.filter(child => !child.name && child.type === node.type)
      parts.push(`${node.type}[${siblings.indexOf(node)}]`)
    }
  }
  return parts.reverse().join('/') || '(scene)'
}

// ---------------------------------------------------------------------------
// Central exception list (packages/scenes/src/audit/exceptions.json)
// ---------------------------------------------------------------------------

export type SceneAuditException = {
  /** Unique, stable id used to report unused exceptions. */
  id: string
  scene: string
  code: SceneAuditCode
  /** Object path prefix; omit only for scene-level issues. */
  object?: string
  checkpoint?: number
  viewport?: SceneAuditViewportName
  /** Geometric/interaction reason. Cultural justifications are not accepted. */
  reason: string
  /** ISO date of the last human review, YYYY-MM-DD. */
  reviewed: string
}

export type SceneAuditExceptionFile = {
  schemaVersion: 1
  exceptions: SceneAuditException[]
}

const VIEWPORTS: readonly SceneAuditViewportName[] = ['short', 'phone', 'desktop']

/** Returns one message per invalid entry; an empty list means the file is valid. */
export function validateExceptionFile(file: unknown, knownScenes: ReadonlySet<string>): string[] {
  const problems: string[] = []
  if (!file || typeof file !== 'object') return ['exceptions file is not an object']
  const { schemaVersion, exceptions } = file as Partial<SceneAuditExceptionFile>
  if (schemaVersion !== 1) problems.push(`schemaVersion must be 1 (got ${String(schemaVersion)})`)
  if (!Array.isArray(exceptions)) return [...problems, 'exceptions must be an array']
  const ids = new Set<string>()
  exceptions.forEach((entry, index) => {
    const at = `exceptions[${index}]${entry && typeof entry.id === 'string' ? ` (${entry.id})` : ''}`
    if (!entry || typeof entry !== 'object') { problems.push(`${at} is not an object`); return }
    if (typeof entry.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(entry.id)) problems.push(`${at}: id must be kebab-case`)
    else if (ids.has(entry.id)) problems.push(`${at}: duplicate id`)
    else ids.add(entry.id)
    if (typeof entry.scene !== 'string' || !knownScenes.has(entry.scene)) problems.push(`${at}: unknown scene ${String(entry.scene)}`)
    if (typeof entry.code !== 'string' || !isSceneAuditCode(entry.code)) problems.push(`${at}: unknown code ${String(entry.code)}`)
    if (entry.object !== undefined && (typeof entry.object !== 'string' || !entry.object)) problems.push(`${at}: object must be a non-empty path`)
    if (entry.checkpoint !== undefined && (!Number.isInteger(entry.checkpoint) || entry.checkpoint < 0)) problems.push(`${at}: checkpoint must be a non-negative integer`)
    if (entry.viewport !== undefined && !VIEWPORTS.includes(entry.viewport)) problems.push(`${at}: viewport must be one of ${VIEWPORTS.join(', ')}`)
    if (typeof entry.reason !== 'string' || entry.reason.trim().length < 4) problems.push(`${at}: reason is required`)
    if (typeof entry.reviewed !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.reviewed)) problems.push(`${at}: reviewed must be YYYY-MM-DD`)
  })
  return problems
}

export function exceptionMatches(exception: SceneAuditException, issue: SceneAuditIssue): boolean {
  if (exception.scene !== issue.scene || exception.code !== issue.code) return false
  if (exception.checkpoint !== undefined && exception.checkpoint !== issue.checkpoint) return false
  if (exception.viewport !== undefined && exception.viewport !== issue.viewport) return false
  if (exception.object !== undefined) {
    if (!issue.object) return false
    if (issue.object !== exception.object && !issue.object.startsWith(`${exception.object}/`)) return false
  }
  return true
}

/**
 * Marks matching issues as exempted (they stay in the report) and returns the
 * ids of central exceptions that matched.
 */
export function applyExceptions(issues: SceneAuditIssue[], exceptions: readonly SceneAuditException[]): string[] {
  const matched = new Set<string>()
  for (const issue of issues) {
    if (issue.exemptedBy) continue
    const hit = exceptions.find(exception => exceptionMatches(exception, issue))
    if (hit) { issue.exemptedBy = `exceptions.json#${hit.id}`; matched.add(hit.id) }
  }
  return [...matched]
}
