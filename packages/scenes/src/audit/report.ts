/**
 * Report format shared by every `npm run scene:audit` check.
 *
 * The envelope (`status`, `errors`, `warnings`, `unitCount`, `details`)
 * deliberately matches the scene-stickers audit reports so the same dashboards
 * and summaries can read both. See docs/scene-audit.md.
 */

export const SCENE_AUDIT_SCHEMA_VERSION = 1

export type SceneAuditSeverity = 'error' | 'warning' | 'info'

/** Check families. `structure` is metadata only; the others mount scenes. */
export type SceneAuditCheck = 'structure' | 'geometry' | 'cues' | 'support' | 'dependency' | 'coplanar' | 'occlusion' | 'lifecycle'
  | 'grounding' | 'bounds' | 'duplicate' | 'scale' | 'interpenetration' | 'crop' | 'crowding'

export const SCENE_AUDIT_CHECKS: readonly SceneAuditCheck[] = ['structure', 'geometry', 'cues', 'support', 'dependency', 'coplanar', 'occlusion', 'lifecycle',
  'grounding', 'bounds', 'duplicate', 'scale', 'interpenetration', 'crop', 'crowding']

/**
 * Every issue code with its family and default severity. Adding a code here is
 * the only way to make it valid in reports and in exceptions.
 */
export const SCENE_AUDIT_CODES = {
  // A. structure / registration (no scene is mounted)
  'registry-duplicate-id': { check: 'structure', severity: 'error' },
  'scene-dir-unregistered': { check: 'structure', severity: 'error' },
  'registry-dir-missing': { check: 'structure', severity: 'error' },
  'registry-not-loadable': { check: 'structure', severity: 'error' },
  'module-meta-mismatch': { check: 'structure', severity: 'error' },
  'host-entry-missing': { check: 'structure', severity: 'error' },
  'host-entry-unregistered': { check: 'structure', severity: 'error' },
  'host-title-mismatch': { check: 'structure', severity: 'error' },
  'host-slug-mismatch': { check: 'structure', severity: 'error' },
  'tradition-card-missing': { check: 'structure', severity: 'error' },
  'environment-profile-missing': { check: 'structure', severity: 'error' },
  'scene-readme-missing': { check: 'structure', severity: 'warning' },
  'scene-test-missing': { check: 'structure', severity: 'info' },
  'audit-exception-invalid': { check: 'structure', severity: 'error' },

  // Harness health. These describe the audit's own coverage, not the scene.
  'harness-mount-failed': { check: 'geometry', severity: 'error' },
  'harness-no-scene-captured': { check: 'geometry', severity: 'error' },
  'harness-camera-aspect': { check: 'cues', severity: 'warning' },
  'harness-check-failed': { check: 'geometry', severity: 'error' },

  // G1. degenerate geometry at a restored checkpoint
  'geometry-nonfinite-position': { check: 'geometry', severity: 'error' },
  'geometry-nonfinite-attribute': { check: 'geometry', severity: 'error' },
  'geometry-nonfinite-transform': { check: 'geometry', severity: 'error' },
  'geometry-index-out-of-range': { check: 'geometry', severity: 'error' },
  'geometry-attribute-count-mismatch': { check: 'geometry', severity: 'error' },
  'geometry-extreme-coordinates': { check: 'geometry', severity: 'error' },
  'material-missing': { check: 'geometry', severity: 'error' },
  'geometry-empty': { check: 'geometry', severity: 'warning' },
  'mesh-zero-world-area': { check: 'geometry', severity: 'info' },

  // F1. interaction cue points outside the real camera frame
  'cue-anchor-nonfinite': { check: 'cues', severity: 'error' },
  'cue-source-offscreen': { check: 'cues', severity: 'error' },
  'cue-destination-offscreen': { check: 'cues', severity: 'error' },
  'cue-source-near-edge': { check: 'cues', severity: 'warning' },
  'cue-on-hidden-object': { check: 'cues', severity: 'warning' },
  'cue-missing-at-checkpoint': { check: 'cues', severity: 'info' },

  // G3. single-object support (contact graph per snapshot)
  'object-unsupported': { check: 'support', severity: 'warning' },

  // G4. cue-declared dependency: moved object vs its destination one step later
  'dependency-detached': { check: 'dependency', severity: 'warning' },
  'dependency-unresolved': { check: 'dependency', severity: 'info' },

  // G5. coplanar same-facing faces of different meshes
  'coplanar-z-fighting': { check: 'coplanar', severity: 'warning' },
  'coplanar-overlap-same-look': { check: 'coplanar', severity: 'info' },
  'coplanar-overlap-hidden': { check: 'coplanar', severity: 'info' },

  // F3. cue anchor hidden behind another mesh
  'cue-anchor-occluded': { check: 'occlusion', severity: 'warning' },
  'cue-anchor-occluded-own-assembly': { check: 'occlusion', severity: 'info' },

  // D. lifecycle and resource release
  'lifecycle-dispose-throws': { check: 'lifecycle', severity: 'error' },
  'lifecycle-double-dispose-throws': { check: 'lifecycle', severity: 'warning' },
  'lifecycle-update-after-dispose-throws': { check: 'lifecycle', severity: 'warning' },
  'lifecycle-render-after-dispose': { check: 'lifecycle', severity: 'warning' },
  'lifecycle-style-not-disposed': { check: 'lifecycle', severity: 'warning' },
  'lifecycle-resource-leak': { check: 'lifecycle', severity: 'warning' },
  'lifecycle-listener-leak': { check: 'lifecycle', severity: 'warning' },
  'lifecycle-frame-after-dispose': { check: 'lifecycle', severity: 'warning' },
  'lifecycle-timer-pending': { check: 'lifecycle', severity: 'info' },

  // G2. whole-scene grounding (port of ritual-stands-grounding.test.ts)
  'scene-not-grounded': { check: 'grounding', severity: 'warning' },
  'scene-legacy-floor': { check: 'grounding', severity: 'warning' },

  // G6. outside the stage
  'object-below-ground': { check: 'bounds', severity: 'warning' },
  'object-outside-view': { check: 'bounds', severity: 'warning' },

  // G7. duplicate meshes
  'duplicate-mesh': { check: 'duplicate', severity: 'warning' },

  // G8. scale sanity
  'scene-scale-extreme': { check: 'scale', severity: 'warning' },
  'cue-object-scale-tiny': { check: 'scale', severity: 'warning' },
  'cue-object-scale-huge': { check: 'scale', severity: 'warning' },

  // G9. interpenetration of closed solids
  'interpenetration': { check: 'interpenetration', severity: 'warning' },
  'interpenetration-same-assembly': { check: 'interpenetration', severity: 'info' },
  'interpenetration-static': { check: 'interpenetration', severity: 'info' },

  // F2. subject crop
  'subject-cropped': { check: 'crop', severity: 'warning' },
  'subject-larger-than-frame': { check: 'crop', severity: 'info' },

  // F4. cue crowding
  'cue-crowding': { check: 'crowding', severity: 'warning' },
} as const satisfies Record<string, { check: SceneAuditCheck; severity: SceneAuditSeverity }>

export type SceneAuditCode = keyof typeof SCENE_AUDIT_CODES

export function isSceneAuditCode(code: string): code is SceneAuditCode {
  return Object.prototype.hasOwnProperty.call(SCENE_AUDIT_CODES, code)
}

/** Viewport names are stable report keys; sizes live in the harness. */
export type SceneAuditViewportName = 'short' | 'phone' | 'desktop'

export type SceneAuditIssue = {
  code: SceneAuditCode
  severity: SceneAuditSeverity
  scene: string
  message: string
  /** Restored `initialProgress`, when the issue came from a mounted snapshot. */
  checkpoint?: number
  viewport?: SceneAuditViewportName
  /** Stable object path from the THREE.Scene root, see `objectPath()`. */
  object?: string
  metrics?: Record<string, number | string | boolean>
  /** Set when an exception matched; exempted issues never count as errors. */
  exemptedBy?: string
}

export type SceneAuditSceneStatus = 'pass' | 'fail' | 'not-applicable'

export type SceneAuditSceneResult = {
  scene: string
  visible: boolean
  engine: string
  steps: number
  checks: SceneAuditCheck[]
  status: SceneAuditSceneStatus
  errors: number
  warnings: number
  infos: number
  exempted: number
  /** Why mounted checks do not apply, e.g. the GLB woodfish engine. */
  notApplicableReason?: string
  harness: {
    mounts: number
    failedMounts: number
    /** Count of createDebugRenderStyle calls per mount; >1 means nested renderers. */
    maxCapturesPerMount: number
    durationMs: number
  }
  /**
   * How much was actually inspected, so an empty issue list cannot hide a
   * vacuous run: visible drawables judged by G1 (summed over checkpoints) and
   * enabled cues projected by F1 (summed over checkpoints × viewports).
   */
  coverage: {
    drawablesChecked: number
    cuesProjected: number
    /** G3: solid meshes and contact clusters judged (summed over checkpoints). */
    supportMeshes?: number
    supportClusters?: number
    /** G4: cue-declared dependencies judged one step later. */
    dependenciesJudged?: number
    /** G5: solid mesh pairs whose bounds came within the candidate gap. */
    coplanarCandidates?: number
    /** F3: on-screen cue anchors ray-tested. */
    occlusionRays?: number
    /** D: resources tracked through dispose, and how many were shared with a previous mount. */
    lifecycleResources?: number
    lifecycleShared?: number
    /** G9: closed mesh pairs tested, and overlapping pairs skipped because a mesh is open. */
    interpenetrationPairs?: number
    interpenetrationSkippedOpen?: number
    /** F2/F4/G6/G7/G8/G2: snapshots judged. */
    batch3Snapshots?: number
    /** Inferred role counts, `role:source` → meshes (summed over checkpoints). */
    roles?: Record<string, number>
  }
  /** Raw measurements behind the thresholds, kept for calibration. */
  samples?: {
    coplanar?: { checkpoint: number; a: string; b: string; areaCm2: number; minGapMm: number; depthSteps: number; sameLook: boolean; reported: boolean; visible?: boolean }[]
    dependency?: { source: string; destination: string; label: string; fromCheckpoint: number; checkpoint: number; gapCm: number | null; mode: string }[]
    interpenetration?: { checkpoint: number; a: string; b: string; depthCm: number; sameAssembly: boolean }[]
    scale?: { checkpoint: number; object: string; maxDimCm: number }[]
  }
  /** Exception ids that matched at least one issue in this scene. */
  matchedExceptions: string[]
  issues: SceneAuditIssue[]
}

export function severityOf(code: SceneAuditCode): SceneAuditSeverity {
  return SCENE_AUDIT_CODES[code].severity
}

export function makeIssue(
  code: SceneAuditCode,
  scene: string,
  message: string,
  extra: Omit<SceneAuditIssue, 'code' | 'severity' | 'scene' | 'message'> = {},
): SceneAuditIssue {
  return { code, severity: severityOf(code), scene, message, ...extra }
}

export function countIssues(issues: readonly SceneAuditIssue[]) {
  let errors = 0, warnings = 0, infos = 0, exempted = 0
  for (const issue of issues) {
    if (issue.exemptedBy) { exempted++; continue }
    if (issue.severity === 'error') errors++
    else if (issue.severity === 'warning') warnings++
    else infos++
  }
  return { errors, warnings, infos, exempted }
}

/**
 * Collapse identical issues (same code/object/checkpoint/viewport) so one bad
 * mesh repeated by many triangles reports once, with the first message kept.
 */
export function dedupeIssues(issues: readonly SceneAuditIssue[]): SceneAuditIssue[] {
  const seen = new Map<string, SceneAuditIssue>()
  for (const issue of issues) {
    const key = [issue.code, issue.scene, issue.object ?? '', issue.checkpoint ?? '', issue.viewport ?? '', issue.message].join('|')
    if (!seen.has(key)) seen.set(key, issue)
  }
  return [...seen.values()]
}
