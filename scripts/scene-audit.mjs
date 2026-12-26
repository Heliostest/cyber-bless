#!/usr/bin/env node
// `npm run scene:audit` — generic checks over every ritual scene.
//
// Spawns the vitest entry files in packages/scenes/src/audit/*.audit.ts
// (structure once, mounted checks sharded across processes), then aggregates
// their per-scene JSON into one report. Read-only for the repository: it only
// writes under the output directory (default artifacts/scene-audit/<time>).
// Conventions, codes and report format: docs/scene-audit.md.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, createWriteStream } from 'node:fs'
import { cpus } from 'node:os'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const scenesPkg = resolve(repo, 'packages/scenes')
const vitestBin = resolve(repo, 'node_modules/vitest/vitest.mjs')
const exceptionsPath = resolve(scenesPkg, 'src/audit/exceptions.json')
const ALL_CHECKS = ['structure', 'geometry', 'cues', 'support', 'dependency', 'coplanar', 'occlusion', 'lifecycle', 'grounding', 'bounds', 'duplicate', 'scale', 'interpenetration', 'crop', 'crowding']
const FIRST_BATCH = ['structure', 'geometry', 'cues']
const SECOND_BATCH = ['support', 'dependency', 'coplanar', 'occlusion', 'lifecycle']
const THIRD_BATCH = ['grounding', 'bounds', 'duplicate', 'scale', 'interpenetration', 'crop', 'crowding']

const usage = `Usage: npm run scene:audit -- [options]
  --ids a,b           Only these scene ids (host catalog ids; default: all 158)
  --visible-only      Only App-visible scenes
  --checks list       Comma list of ${ALL_CHECKS.join(', ')}
                      (default: all; 'first' = ${FIRST_BATCH.join(',')};
                       'second' = ${SECOND_BATCH.join(',')}; 'third' = ${THIRD_BATCH.join(',')})
  --jobs N            Parallel vitest processes for mounted checks (default: min(4, cpus))
  --out DIR           Output directory (default: artifacts/scene-audit/<timestamp>)
  --gate-hidden       Hidden scenes' errors also fail the run (default: report only)
  --strict-warnings   Warnings in the gated scope also fail the run
  --help
Exit codes: 0 gate passed, 1 gate failed, 2 the audit itself could not complete.`

function parseArgs(argv) {
  const options = { checks: [...ALL_CHECKS], jobs: Math.max(1, Math.min(4, cpus().length)), visibleOnly: false, gateHidden: false, strictWarnings: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const value = () => {
      const next = argv[++i]
      if (next === undefined || next.startsWith('--')) throw new Error(`Missing value for ${arg}`)
      return next
    }
    if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--ids') options.ids = value().split(',').map(id => id.trim()).filter(Boolean)
    else if (arg === '--visible-only') options.visibleOnly = true
    else if (arg === '--checks') { const raw = value(); const named = { first: FIRST_BATCH, second: SECOND_BATCH, third: THIRD_BATCH }; options.checks = raw.split(',').map(check => check.trim()).filter(Boolean).flatMap(check => named[check] ?? [check]) }
    else if (arg === '--jobs') options.jobs = Number(value())
    else if (arg === '--out') options.out = resolve(value())
    else if (arg === '--gate-hidden') options.gateHidden = true
    else if (arg === '--strict-warnings') options.strictWarnings = true
    else throw new Error(`Unknown option: ${arg}`)
  }
  for (const check of options.checks) if (!ALL_CHECKS.includes(check)) throw new Error(`Unknown check: ${check}`)
  if (!options.checks.length) throw new Error('--checks is empty')
  if (!Number.isInteger(options.jobs) || options.jobs < 1) throw new Error('--jobs must be a positive integer')
  return options
}

function timestamp() {
  const d = new Date(), p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

function git(args) {
  const res = spawnSync('git', args, { cwd: repo, encoding: 'utf8' })
  return res.status === 0 ? res.stdout.trim() : undefined
}

function runVitest(name, file, env, logDir) {
  return new Promise(done => {
    const log = createWriteStream(resolve(logDir, `${name}.log`))
    const child = spawn(process.execPath, [vitestBin, 'run', '--config', 'vitest.audit.config.ts', file], {
      cwd: scenesPkg,
      env: { ...process.env, ...env, FORCE_COLOR: '0' },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    child.stdout.pipe(log, { end: false })
    child.stderr.pipe(log, { end: false })
    child.on('error', error => { log.end(`\n[spawn error] ${error.message}\n`); done({ name, code: 2 }) })
    child.on('close', code => { log.end(`\n[exit ${code}]\n`); done({ name, code: code ?? 2 }) })
  })
}

const readJson = path => JSON.parse(readFileSync(path, 'utf8'))

function bump(table, code, severity, exempted) {
  table[code] ??= { error: 0, warning: 0, info: 0, exempted: 0 }
  if (exempted) table[code].exempted++
  else table[code][severity]++
}

function summaryMarkdown(report) {
  const lines = [
    `# Scene audit ${report.status === 'pass' ? '通过' : '未通过'}`,
    '',
    `- 时间：${report.createdAt}；源码：\`${report.source.gitHead ?? 'unknown'}\`（未提交改动 ${report.source.gitDirtyFiles ?? '?'} 个文件）`,
    `- 检查：${report.config.checks.join(', ')}；场景：${report.unitCount}（可见 ${report.scenes.filter(s => s.visible).length}）；门禁范围：${report.config.gateHidden ? '全部场景' : '可见场景 + 结构'}${report.config.strictWarnings ? '，警告也拦截' : ''}`,
    `- 合计：错误 ${report.errors}（计入门禁 ${report.gatedErrors}），警告 ${report.warnings}（计入门禁 ${report.gatedWarnings}），提示 ${report.infos}，已豁免 ${report.exempted}`,
    `- 挂载：${report.harness.mounts} 次，失败 ${report.harness.failedMounts} 次；G1 可见网格 ${report.harness.drawablesChecked}，F1 cue ${report.harness.cuesProjected}，G3 实体网格 ${report.harness.supportMeshes}（簇 ${report.harness.supportClusters}），G4 依赖 ${report.harness.dependenciesJudged}，G5 候选对 ${report.harness.coplanarCandidates}，F3 射线 ${report.harness.occlusionRays}，D 资源 ${report.harness.lifecycleResources}（跨挂载共享 ${report.harness.lifecycleShared}），G9 闭合配对 ${report.harness.interpenetrationPairs}（开放跳过 ${report.harness.interpenetrationSkippedOpen}），第三批快照 ${report.harness.batch3Snapshots}（均为累计次数）；耗时 ${(report.durationMs / 1000).toFixed(1)} s`,
    '',
    '## 按问题码',
    '',
    '| code | error | warning | info | exempted |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...Object.entries(report.issueCountsByCode).sort().map(([code, c]) => `| \`${code}\` | ${c.error} | ${c.warning} | ${c.info} | ${c.exempted} |`),
    '',
  ]
  const failing = report.scenes.filter(scene => scene.errors > 0)
  lines.push('## 有错误的场景', '')
  if (!failing.length) lines.push('无。', '')
  else {
    lines.push('| scene | 可见 | errors | warnings |', '| --- | --- | ---: | ---: |')
    for (const scene of failing) lines.push(`| \`${scene.scene}\` | ${scene.visible ? '是' : '否'} | ${scene.errors} | ${scene.warnings} |`)
    lines.push('')
  }
  const shown = report.issues.filter(issue => !issue.exemptedBy && issue.severity !== 'info')
  lines.push(`## 错误与警告明细（${shown.length} 条，最多列 200 条；完整内容见 report.json）`, '')
  for (const issue of shown.slice(0, 200)) {
    const where = [issue.checkpoint !== undefined ? `@${issue.checkpoint}` : '', issue.viewport ?? ''].filter(Boolean).join(' ')
    lines.push(`- **${issue.severity}** \`${issue.code}\` \`${issue.scene}\`${where ? ` ${where}` : ''}：${issue.message}`)
  }
  if (report.unusedExceptions.length) {
    lines.push('', '## 未被触发的豁免', '', ...report.unusedExceptions.map(e => `- \`${e.id}\`（${e.scene} / ${e.code}）`))
  }
  if (report.noCoverage.length) lines.push('', '## 未检查到任何对象的场景', '', ...report.noCoverage.map(p => `- ${p}`))
  if (report.toolProblems.length) lines.push('', '## 审计自身问题', '', ...report.toolProblems.map(p => `- ${p}`))
  return `${lines.join('\n')}\n`
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) { console.log(usage); return 0 }
  const started = Date.now()
  const out = options.out ?? resolve(repo, 'artifacts/scene-audit', timestamp())
  if (existsSync(out) && readdirSync(out).length) throw new Error(`Output directory is not empty: ${out}`)
  const logDir = resolve(out, 'logs')
  mkdirSync(logDir, { recursive: true })

  const baseEnv = {
    SCENE_AUDIT_OUT: out,
    ...(options.ids ? { SCENE_AUDIT_IDS: options.ids.join(',') } : {}),
    ...(options.visibleOnly ? { SCENE_AUDIT_VISIBLE_ONLY: '1' } : {}),
  }
  const mounted = options.checks.filter(check => check !== 'structure')
  const runs = []
  if (options.checks.includes('structure')) {
    runs.push(runVitest('structure', 'src/audit/structure.audit.ts', { ...baseEnv, SCENE_AUDIT_CHECKS: 'structure', SCENE_AUDIT_SHARD: '1/1' }, logDir))
  }
  if (mounted.length) {
    for (let k = 1; k <= options.jobs; k++) {
      runs.push(runVitest(`scenes-${k}-of-${options.jobs}`, 'src/audit/scene-checks.audit.ts',
        { ...baseEnv, SCENE_AUDIT_CHECKS: mounted.join(','), SCENE_AUDIT_SHARD: `${k}/${options.jobs}` }, logDir))
    }
  }
  console.error(`scene:audit → ${relative(repo, out) || out} (${runs.length} vitest processes)`)
  const exits = await Promise.all(runs)

  const toolProblems = exits.filter(exit => exit.code !== 0).map(exit => `vitest process ${exit.name} exited with ${exit.code}; see logs/${exit.name}.log`)
  let structure
  if (options.checks.includes('structure')) {
    const path = resolve(out, 'structure.json')
    if (existsSync(path)) structure = readJson(path)
    else toolProblems.push('structure.json was not written')
  }

  const shardDir = resolve(out, 'shards')
  const expected = new Set()
  let codes = structure?.codes ?? {}
  if (mounted.length) {
    const shardFiles = existsSync(shardDir) ? readdirSync(shardDir).filter(file => file.endsWith('.json')) : []
    if (shardFiles.length !== options.jobs) toolProblems.push(`expected ${options.jobs} shard manifests, found ${shardFiles.length}`)
    for (const file of shardFiles) {
      const shard = readJson(resolve(shardDir, file))
      shard.targets.forEach(id => expected.add(id))
      codes = shard.codes ?? codes
    }
  }
  const scenes = []
  const scenesDir = resolve(out, 'scenes')
  for (const id of [...expected].sort()) {
    const path = resolve(scenesDir, `${id}.json`)
    if (existsSync(path)) scenes.push(readJson(path))
    else toolProblems.push(`no result for scene ${id}`)
  }

  const issues = [...(structure?.issues ?? []), ...scenes.flatMap(scene => scene.issues)]
  const visibleById = new Map(scenes.map(scene => [scene.scene, scene.visible]))
  const issueCountsByCode = {}
  let errors = 0, warnings = 0, infos = 0, exempted = 0, gatedErrors = 0, gatedWarnings = 0
  for (const issue of issues) {
    bump(issueCountsByCode, issue.code, issue.severity, Boolean(issue.exemptedBy))
    if (issue.exemptedBy) { exempted++; continue }
    const gated = options.gateHidden || codes[issue.code]?.check === 'structure' || visibleById.get(issue.scene) !== false
    if (issue.severity === 'error') { errors++; if (gated) gatedErrors++ }
    else if (issue.severity === 'warning') { warnings++; if (gated) gatedWarnings++ }
    else infos++
  }

  // Exceptions whose scene and check ran but that matched nothing are stale.
  const matched = new Set([...(structure?.matchedExceptions ?? []), ...scenes.flatMap(scene => scene.matchedExceptions)])
  const audited = new Map(scenes.map(scene => [scene.scene, new Set(scene.checks)]))
  const unusedExceptions = []
  try {
    for (const exception of readJson(exceptionsPath).exceptions ?? []) {
      if (matched.has(exception.id)) continue
      const family = codes[exception.code]?.check
      const ran = family === 'structure' ? Boolean(structure) : audited.get(exception.scene)?.has(family)
      if (ran) unusedExceptions.push({ id: exception.id, scene: exception.scene, code: exception.code })
    }
  } catch (error) {
    toolProblems.push(`could not read exceptions.json: ${error.message}`)
  }
  gatedWarnings += unusedExceptions.length
  warnings += unusedExceptions.length

  const coverageKeys = ['drawablesChecked', 'cuesProjected', 'supportMeshes', 'supportClusters', 'dependenciesJudged', 'coplanarCandidates', 'occlusionRays', 'lifecycleResources', 'lifecycleShared', 'interpenetrationPairs', 'interpenetrationSkippedOpen', 'batch3Snapshots']
  const harness = scenes.reduce((sum, scene) => {
    sum.mounts += scene.harness.mounts
    sum.failedMounts += scene.harness.failedMounts
    for (const key of coverageKeys) sum[key] += scene.coverage?.[key] ?? 0
    return sum
  }, { mounts: 0, failedMounts: 0, ...Object.fromEntries(coverageKeys.map(key => [key, 0])) })
  const roleTotals = {}
  for (const scene of scenes) for (const [key, count] of Object.entries(scene.coverage?.roles ?? {})) roleTotals[key] = (roleTotals[key] ?? 0) + count
  // Applicable scenes where a requested check inspected nothing are listed so a
  // silently vacuous harness is visible.
  const noCoverage = scenes.filter(scene => scene.status !== 'not-applicable').flatMap(scene => [
    ...(scene.checks.includes('geometry') && !scene.coverage?.drawablesChecked ? [`${scene.scene}: geometry inspected 0 drawables`] : []),
    ...(scene.checks.includes('cues') && !scene.coverage?.cuesProjected ? [`${scene.scene}: cues projected 0 enabled cues`] : []),
    ...(scene.checks.includes('support') && !scene.coverage?.supportMeshes ? [`${scene.scene}: support inspected 0 solid meshes`] : []),
    ...(scene.checks.includes('occlusion') && !scene.coverage?.occlusionRays ? [`${scene.scene}: occlusion cast 0 rays`] : []),
    ...(scene.checks.includes('lifecycle') && !scene.coverage?.lifecycleResources ? [`${scene.scene}: lifecycle tracked 0 resources`] : []),
  ])
  const gateFailed = gatedErrors > 0 || (options.strictWarnings && gatedWarnings > 0)
  const status = toolProblems.length ? 'error' : gateFailed ? 'fail' : 'pass'
  const dirty = git(['status', '--porcelain'])
  const report = {
    schemaVersion: 1,
    tool: 'scene-audit',
    createdAt: new Date().toISOString(),
    source: { gitHead: git(['rev-parse', 'HEAD']), gitDirtyFiles: dirty === undefined ? undefined : dirty.split('\n').filter(Boolean).length },
    config: { checks: options.checks, ids: options.ids ?? null, visibleOnly: options.visibleOnly, jobs: options.jobs, gateHidden: options.gateHidden, strictWarnings: options.strictWarnings },
    status,
    passed: status === 'pass',
    errors,
    warnings,
    infos,
    exempted,
    gatedErrors,
    gatedWarnings,
    unitCount: scenes.length,
    details: issues.filter(issue => !issue.exemptedBy && issue.severity !== 'info').map(issue => `[${issue.severity}] ${issue.code} ${issue.scene}${issue.checkpoint !== undefined ? `@${issue.checkpoint}` : ''}${issue.viewport ? ` ${issue.viewport}` : ''}: ${issue.message}`),
    issueCountsByCode,
    harness,
    roleTotals,
    noCoverage,
    durationMs: Date.now() - started,
    toolProblems,
    unusedExceptions,
    structure: structure ? { registry: structure.registry, hostEntries: structure.hostEntries, sceneDirs: structure.sceneDirs, errors: structure.errors, warnings: structure.warnings, infos: structure.infos, exempted: structure.exempted, durationMs: structure.durationMs } : null,
    scenes: scenes.map(({ issues: _issues, matchedExceptions: _matched, samples: _samples, ...rest }) => rest),
    samples: Object.fromEntries(scenes.filter(scene => scene.samples).map(scene => [scene.scene, scene.samples])),
    issues,
  }
  writeFileSync(resolve(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
  writeFileSync(resolve(out, 'summary.md'), summaryMarkdown(report))
  console.log(JSON.stringify({
    status, errors, warnings, infos, exempted, gatedErrors, gatedWarnings, unitCount: report.unitCount,
    mounts: harness.mounts, failedMounts: harness.failedMounts, drawablesChecked: harness.drawablesChecked, cuesProjected: harness.cuesProjected,
    noCoverage: noCoverage.length, toolProblems: toolProblems.length,
    unusedExceptions: unusedExceptions.length, durationMs: report.durationMs, output: relative(repo, out) || out,
  }))
  return status === 'error' ? 2 : status === 'fail' ? 1 : 0
}

main().then(code => { process.exitCode = code }, error => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 2
})
