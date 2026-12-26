/**
 * G9 — interpenetration. For pairs of closed (watertight) solid meshes whose
 * bounds overlap, up to 400 vertices of each mesh are tested for lying inside
 * the other (ray parity); the deepest inside vertex's distance to the other
 * surface is the penetration depth. Open meshes (tubes, planes, uncapped
 * lathes) cannot be tested and are counted as skipped.
 *
 * Ritual objects often sink into each other on purpose (a stick into ash, a
 * pin into a board, beads on a cord), so the depth is judged with the
 * relationship: parts of the same assembly are info — both inferred as
 * support (furniture joinery), a shared name stem of two or more hyphen
 * segments, or a shared parent group up to three levels (never a top-level
 * world group). Different objects are a warning at ≥ 1.5 cm (centimetre
 * scale; props are ~2–3× real size) only when one of them is interactive — a
 * cue object or cue destination seen at this or an earlier checkpoint;
 * overlaps inside static dressing (roots in soil, beans in a hopper, a pin
 * through a limb) are `interpenetration-static` info.
 */
import type * as THREE from 'three'
import { readAuditExemption } from '../conventions'
import { isClosedMesh, meshBoundsGap, pointInsideMesh, pointMeshDistance, type KernelMesh, type Vec3Tuple } from '../geometry-kernel'
import { makeIssue, type SceneAuditIssue } from '../report'
import { isInSubtree, round, type SolidMesh } from './solid-meshes'

export const PENETRATION_WARN_M = 0.015
/** Pairs shallower than this are not sampled for calibration (5 mm). */
const SAMPLE_MIN_M = 0.005
const MAX_SAMPLES = 400

export type InterpenetrationSample = { checkpoint: number; a: string; b: string; depthCm: number; sameAssembly: boolean }
export type InterpenetrationStats = { pairsTested: number; skippedOpen: number }

function vertices(mesh: KernelMesh): Vec3Tuple[] {
  const total = mesh.triCount * 3
  const step = Math.max(1, Math.floor(total / MAX_SAMPLES))
  const out: Vec3Tuple[] = []
  for (let i = 0; i < total; i += step) out.push([mesh.positions[i * 3]!, mesh.positions[i * 3 + 1]!, mesh.positions[i * 3 + 2]!])
  return out
}

function penetration(a: KernelMesh, b: KernelMesh): number {
  let depth = 0
  for (const v of vertices(a)) {
    if (!pointInsideMesh(b, v)) continue
    const d = pointMeshDistance(b, v, 1)
    if (Number.isFinite(d)) depth = Math.max(depth, d)
  }
  return depth
}

/** Shared name stem of at least two hyphen segments, e.g. omikuji-stand-apron / omikuji-stand-leg. */
function sharedStem(a: string, b: string): boolean {
  const sa = a.replace(/\[\d+\]$/, '').split('-'), sb = b.replace(/\[\d+\]$/, '').split('-')
  let n = 0
  while (n < sa.length - 1 && n < sb.length - 1 && sa[n] === sb[n]) n++
  return n >= 2
}

function sameAssembly(A: SolidMesh, B: SolidMesh, scene: THREE.Object3D): boolean {
  // Joinery of one piece of furniture (legs into an apron, pins into a board).
  if (A.role.role === 'support' && B.role.role === 'support') return true
  if (sharedStem(A.mesh.name, B.mesh.name)) return true
  for (let level = 0, cur = A.mesh.parent; level < 3 && cur && cur !== scene && cur.parent !== scene; level++, cur = cur.parent) {
    if (isInSubtree(B.mesh, cur)) return true
  }
  return false
}

export function auditInterpenetration(
  scene: THREE.Object3D,
  solids: readonly SolidMesh[],
  context: { sceneId: string; checkpoint: number },
  samples?: InterpenetrationSample[],
  stats?: InterpenetrationStats,
  /** Object paths of cue objects and their destinations seen so far; overlaps elsewhere are static dressing. */
  interactivePaths?: ReadonlySet<string>,
): SceneAuditIssue[] {
  const interactive = (solid: SolidMesh) => !interactivePaths || [...interactivePaths].some(path => solid.path === path || solid.path.startsWith(`${path}/`))
  const issues: SceneAuditIssue[] = []
  const closed = new Map<SolidMesh, boolean>()
  const isClosed = (s: SolidMesh) => { let c = closed.get(s); if (c === undefined) { c = isClosedMesh(s.kernel); closed.set(s, c) } return c }
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const A = solids[i]!, B = solids[j]!
      if (meshBoundsGap(A.kernel, B.kernel) > 0) continue
      if (!isClosed(A) || !isClosed(B)) { if (stats) stats.skippedOpen++; continue }
      if (stats) stats.pairsTested++
      const depth = Math.max(penetration(A.kernel, B.kernel), penetration(B.kernel, A.kernel))
      if (depth < SAMPLE_MIN_M) continue
      const assembly = sameAssembly(A, B, scene)
      samples?.push({ checkpoint: context.checkpoint, a: A.path, b: B.path, depthCm: round(depth * 100), sameAssembly: assembly })
      if (depth < PENETRATION_WARN_M) continue
      const code = assembly ? 'interpenetration-same-assembly' : interactive(A) || interactive(B) ? 'interpenetration' : 'interpenetration-static'
      const issue = makeIssue(code, context.sceneId,
        `${A.path} ↔ ${B.path}: closed solids overlap ${(depth * 100).toFixed(1)} cm deep${assembly ? ' (parts of one assembly)' : code === 'interpenetration-static' ? ' (static dressing, no interactive object involved)' : ' (involves an object the player handles)'}`,
        { checkpoint: context.checkpoint, object: A.path, metrics: { other: B.path, depthCm: round(depth * 100) } })
      const reason = readAuditExemption(A.mesh, code) ?? readAuditExemption(B.mesh, code)
      if (reason) issue.exemptedBy = `userData.audit: ${reason}`
      issues.push(issue)
    }
  }
  return issues
}
