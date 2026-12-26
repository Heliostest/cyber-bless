/**
 * G3 — single-object support. Builds a contact graph over the solid meshes of
 * one snapshot: two meshes touch when their exact surface clearance is within
 * `contactGapM`; a mesh touches the ground when its lowest point is within
 * `groundGapM` of the scene's environment surface (the shared cozy ground is
 * mocked out, so `getEnvironmentSurfaceY` stands in for it). A connected
 * cluster is supported when it touches the ground or contains an anchored
 * mesh (water plane, hand/arm, frame-edge crop, or an explicit hanging /
 * floating / held tag). Every other cluster is reported once, at the deepest
 * common ancestor of its meshes, with the gap to the nearest other surface.
 *
 * Unlike ritual-stands-grounding.test.ts (lowest point of the whole scene),
 * this judges each object cluster. Thresholds are centimetre scale; see
 * docs/scene-audit.md for the calibration.
 */
import type * as THREE from 'three'
import { objectPath, readAuditExemption } from '../conventions'
import { minMeshClearance, meshBoundsGap } from '../geometry-kernel'
import { makeIssue, type SceneAuditIssue } from '../report'
import { commonAncestor, round, type SolidMesh } from './solid-meshes'

/** Surfaces closer than this count as touching (1 cm: props are modelled at roughly 2–3× real size; calibrated on b2-full-2). */
export const SUPPORT_CONTACT_GAP_M = 0.01
/** Lowest point within this of the environment surface counts as on the ground (1 cm, as the grounding sweep). */
export const SUPPORT_GROUND_GAP_M = 0.01
/** How far to look for the nearest surface when describing an unsupported cluster. */
export const SUPPORT_SEARCH_M = 0.5

export type SupportContext = {
  sceneId: string
  checkpoint: number
  /** Heights that count as ground: environment surface, and the riverbed for river scenes. */
  groundLevels: number[]
}

export type SupportStats = { meshes: number; clusters: number; unsupported: number }

class UnionFind {
  private parent: number[]
  constructor(size: number) { this.parent = Array.from({ length: size }, (_, i) => i) }
  find(i: number): number { while (this.parent[i] !== i) { this.parent[i] = this.parent[this.parent[i]!]!; i = this.parent[i]! } return i }
  union(a: number, b: number) { const ra = this.find(a), rb = this.find(b); if (ra !== rb) this.parent[ra] = rb }
}

export function auditSupport(solids: readonly SolidMesh[], context: SupportContext, stats?: SupportStats): SceneAuditIssue[] {
  const issues: SceneAuditIssue[] = []
  const n = solids.length
  const uf = new UnionFind(n)
  const grounded = solids.map(solid => context.groundLevels.some(level => solid.kernel.boundsMin[1] <= level + SUPPORT_GROUND_GAP_M))

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (uf.find(i) === uf.find(j)) continue
      const a = solids[i]!.kernel, b = solids[j]!.kernel
      if (meshBoundsGap(a, b) > SUPPORT_CONTACT_GAP_M) continue
      if (minMeshClearance(a, b, SUPPORT_CONTACT_GAP_M) <= SUPPORT_CONTACT_GAP_M) uf.union(i, j)
    }
  }

  const clusters = new Map<number, number[]>()
  for (let i = 0; i < n; i++) {
    const root = uf.find(i)
    clusters.set(root, [...(clusters.get(root) ?? []), i])
  }
  let unsupported = 0
  for (const members of clusters.values()) {
    if (members.some(i => grounded[i] || solids[i]!.role.anchored)) continue
    unsupported++
    const memberSet = new Set(members)
    // Nearest other surface (another cluster or the ground) to describe the gap.
    let nearest = Infinity, nearestPath = ''
    for (const i of members) {
      for (let j = 0; j < n; j++) {
        if (memberSet.has(j)) continue
        if (meshBoundsGap(solids[i]!.kernel, solids[j]!.kernel) > Math.min(nearest, SUPPORT_SEARCH_M)) continue
        const d = minMeshClearance(solids[i]!.kernel, solids[j]!.kernel, Math.min(nearest, SUPPORT_SEARCH_M))
        if (d < nearest) { nearest = d; nearestPath = solids[j]!.path }
      }
    }
    const minY = Math.min(...members.map(i => solids[i]!.kernel.boundsMin[1]))
    const groundGap = Math.min(...context.groundLevels.map(level => minY - level))
    if (groundGap < nearest) { nearest = groundGap; nearestPath = '(environment ground)' }
    const objects = members.map(i => solids[i]!.mesh)
    const anchor = commonAncestor(objects) as THREE.Object3D
    const path = objectPath(anchor)
    const size = [0, 1, 2].map(axis =>
      Math.max(...members.map(i => solids[i]!.kernel.boundsMax[axis]!)) - Math.min(...members.map(i => solids[i]!.kernel.boundsMin[axis]!)))
    const issue = makeIssue('object-unsupported', context.sceneId,
      `${path}: ${members.length} mesh(es) touch neither the ground nor a supported object; nearest surface ${Number.isFinite(nearest) ? `${(nearest * 100).toFixed(1)} cm` : `> ${SUPPORT_SEARCH_M * 100} cm`} away (${nearestPath || 'none'})`,
      {
        checkpoint: context.checkpoint,
        object: path,
        metrics: {
          meshes: members.length,
          gapCm: Number.isFinite(nearest) ? round(nearest * 100) : -1,
          nearest: nearestPath || 'none',
          minYm: round(minY, 4),
          sizeCm: size.map(v => round(v * 100, 1)).join('×'),
          sample: solids[members[0]!]!.path,
          members: members.slice(0, 8).map(i => solids[i]!.path.slice(path.length + 1) || solids[i]!.path).join(' | ') + (members.length > 8 ? ` | …+${members.length - 8}` : ''),
          roles: [...new Set(members.map(i => `${solids[i]!.role.role}:${solids[i]!.role.source}`))].join(','),
        },
      })
    const reason = readAuditExemption(anchor, 'object-unsupported') ?? (members.every(i => readAuditExemption(solids[i]!.mesh, 'object-unsupported')) ? readAuditExemption(solids[members[0]!]!.mesh, 'object-unsupported') : undefined)
    if (reason) issue.exemptedBy = `userData.audit: ${reason}`
    issues.push(issue)
  }
  if (stats) { stats.meshes += n; stats.clusters += clusters.size; stats.unsupported += unsupported }
  return issues
}
