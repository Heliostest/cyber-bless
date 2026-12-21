import * as THREE from 'three'
import { Line2 } from 'three/addons/lines/Line2.js'
import { LineGeometry } from 'three/addons/lines/LineGeometry.js'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { graphemes } from '@wbr/i18n/text'
import { animate } from 'animejs'
import { applyCueGlass, type CueBackdrop } from './cue-backdrop'

/** Reserved for annotations: the main camera never includes this layer. */
export const CUE_LAYER = 31
/** Screen-space standoff before the prop anchor so leaders point cleanly at the marker dot without covering it. */
export const CUE_LEADER_STANDOFF_PX = 10
const CUE_LEADER_MIN_SPAN_PX = 20
const CUE_LEADER_HIDE_SPAN_PX = 18
export type CuePoint = { x: number; y: number; z: number }
export type CueBox = { x: number; y: number; width: number; height: number }

function wrap(text: string, width: number, measure: (text: string) => number, locale: string) {
  const words = typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter(locale || undefined, { granularity: 'word' }).segment(text)].map(value => value.segment)
    : graphemes(text)
  const lines: string[] = []; let line = ''
  for (const word of words) for (const part of measure(word) > width ? graphemes(word) : [word]) {
    if (line && measure(line + part) > width) { lines.push(line.trim()); line = '' }
    line += part
  }
  if (line) lines.push(line.trim())
  return lines.length ? lines : ['']
}
function overlap(a: CueBox, b: CueBox) {
  return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
}

/** A camera-facing, measured label and a leader, with no input surface. */
export function createCuePlacard(parent: THREE.Group, backdrop?: CueBackdrop) {
  let map: THREE.CanvasTexture | undefined
  const material = new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, toneMapped: false, fog: false })
  const glassSize = new THREE.Vector2()
  if (backdrop) applyCueGlass(material, backdrop, glassSize)
  const board = new THREE.Sprite(material)
  // Own the quad as well as its texture: disposing a board must neither leak
  // its geometry nor invalidate Three's shared Sprite quad used by other scenes.
  board.geometry = board.geometry.clone()
  board.name = 'interaction-cue-placard'; board.layers.set(CUE_LAYER); board.renderOrder = 1001
  const geometry = new LineGeometry()
    .setPositions([0, 0, 0, 0, 0, 0])
    // Luminous warm ivory near the placard transitioning to rich sunlit gold near the target dot.
    .setColors([1.0, 0.99, 0.95, 0.99, 0.91, 0.74])
  // Crisp screen-space cased stroke (~2.4px warm-ivory core + ~0.9px warm-umber contrast border)
  // so the connector reads clearly over both bright clouds/walls and dark timber/night scenes.
  const lineOpacity = .95
  const lineMaterial = new LineMaterial({ color: 0xfff8ea, linewidth: 4.2, vertexColors: true, worldUnits: false, transparent: true, opacity: lineOpacity,
    depthTest: false, depthWrite: false, toneMapped: false, fog: false })
  lineMaterial.customProgramCacheKey = () => 'cue-parchment-gold-leader-v2'
  lineMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      'gl_FragColor = vec4( diffuseColor.rgb, alpha );',
      [
        'float cueCapY = ( vUv.y > 0.0 ) ? max( 0.0, vUv.y - 1.0 ) : min( 0.0, vUv.y + 1.0 );',
        'float cueRadial = ( abs( vUv.y ) > 1.0 ) ? length( vec2( vUv.x, cueCapY ) ) : abs( vUv.x );',
        'float cueBorderMix = smoothstep( 0.48, 0.66, cueRadial );',
        'float cueEdgeAa = 1.0 - smoothstep( 0.76, 1.0, cueRadial );',
        'float cueTipFade = mix( 1.0, 0.84, smoothstep( 0.55, 1.0, clamp( vUv.y * 0.5 + 0.5, 0.0, 1.0 ) ) );',
        'vec3 cueStrokeRgb = mix( diffuseColor.rgb, vec3( 0.24, 0.17, 0.13 ), cueBorderMix );',
        'float cueStrokeAlpha = alpha * mix( 1.0, 0.68, cueBorderMix ) * cueEdgeAa * cueTipFade;',
        'gl_FragColor = vec4( cueStrokeRgb, cueStrokeAlpha );',
      ].join('\n\t'),
    )
  }
  const leader = new Line2(geometry, lineMaterial)
  leader.name = 'interaction-cue-leader'; leader.layers.set(CUE_LAYER); leader.renderOrder = 1000
  board.frustumCulled = leader.frustumCulled = false
  board.raycast = leader.raycast = () => {}
  parent.add(leader, board)
  let key = '', contentKey = '', width = 0, height = 0, previous: CueBox | undefined
  let lastHeading = Number.NaN
  let transition: ReturnType<typeof animate> | undefined, started = 0
  const reveal = { value: 1, fade: 1, leader: 1, point: 1, lift: 0 }
  let leaderSpanScale = 1
  let departing = false, layoutFrom: CueBox | undefined
  let pose: { box: CueBox; from: CuePoint; view: { width: number; height: number }; camera: THREE.Camera } | undefined
  let retiring: { sprite: THREE.Sprite; origin: THREE.Vector3; opacity: number } | undefined
  function releaseRetiring() {
    if (!retiring) return
    retiring.sprite.removeFromParent(); retiring.sprite.material.map?.dispose(); retiring.sprite.material.dispose()
    retiring = undefined
  }
  function settle() {
    transition?.cancel(); transition = undefined; reveal.value = reveal.fade = reveal.leader = reveal.point = 1; reveal.lift = 0
    departing = false; layoutFrom = undefined
    releaseRetiring()
  }
  function sample(now: number, motion: boolean) {
    if (!motion) settle()
    if (transition) {
      transition.seek(Math.max(0, now - started), true)
      if (now - started >= transition.duration) {
        if (!departing) settle()
        else { transition.cancel(); transition = undefined; reveal.value = reveal.fade = reveal.leader = reveal.point = 0; reveal.lift = -3; releaseRetiring() }
      }
    }
    material.opacity = reveal.value * reveal.fade
    lineMaterial.opacity = lineOpacity * leaderSpanScale * Math.min(1, reveal.leader * 4)
    leader.visible = reveal.leader > .001 && leaderSpanScale > .001
  }
  const at = new THREE.Vector3(), across = new THREE.Vector3(), above = new THREE.Vector3()
  function world(x: number, y: number, z: number, view: { width: number; height: number }, camera: THREE.Camera, out: THREE.Vector3) {
    return out.set(x / view.width * 2 - 1, 1 - y / view.height * 2, z).unproject(camera)
  }
  function draw({ box, from, view, camera }: NonNullable<typeof pose>) {
    const y = Math.max(10, Math.min(view.height - box.height - 10, box.y + reveal.lift))
    world(box.x + box.width/2, y + box.height/2, from.z, view, camera, at)
    world(box.x + box.width, y + box.height/2, from.z, view, camera, across)
    world(box.x + box.width/2, y, from.z, view, camera, above)
    board.position.copy(at); board.scale.set(at.distanceTo(across) * 2, at.distanceTo(above) * 2, 1)
    if (retiring) {
      retiring.sprite.material.opacity = retiring.opacity * (1 - reveal.value) * reveal.fade
      retiring.sprite.position.copy(retiring.origin).addScaledVector(above.sub(at), reveal.value * 6 / height)
    }
    const edgeX = Math.max(box.x + 8, Math.min(box.x + box.width - 8, from.x))
    const edgeY = Math.max(y + 6, Math.min(y + box.height - 6, from.y))
    const dx = from.x - edgeX, dy = from.y - edgeY
    const span = Math.hypot(dx, dy)
    world(edgeX, edgeY, from.z, view, camera, at)
    if (span <= CUE_LEADER_HIDE_SPAN_PX) {
      leaderSpanScale = 0
      across.copy(at)
    } else {
      leaderSpanScale = span >= CUE_LEADER_MIN_SPAN_PX
        ? 1
        : (span - CUE_LEADER_HIDE_SPAN_PX) / (CUE_LEADER_MIN_SPAN_PX - CUE_LEADER_HIDE_SPAN_PX)
      const standoff = span >= CUE_LEADER_MIN_SPAN_PX
        ? CUE_LEADER_STANDOFF_PX
        : Math.min(CUE_LEADER_STANDOFF_PX, Math.max(0, span - 2))
      const targetX = from.x - (dx / span) * standoff
      const targetY = from.y - (dy / span) * standoff
      world(targetX, targetY, from.z, view, camera, across).lerp(at, 1 - reveal.leader)
    }
    lineMaterial.opacity = lineOpacity * leaderSpanScale * Math.min(1, reveal.leader * 4)
    leader.visible = reveal.leader > .001 && leaderSpanScale > .001
    const start = geometry.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute
    const end = geometry.getAttribute('instanceEnd') as THREE.InterleavedBufferAttribute
    start.setXYZ(0, at.x, at.y, at.z); end.setXYZ(0, across.x, across.y, across.z); start.needsUpdate = true
  }
  return {
    get animating() { return !!transition },
    get pointOpacity() { return reveal.point },
    get exitComplete() { return departing && !transition },
    exit(now = performance.now()) {
      sample(now, true); transition?.cancel(); layoutFrom = undefined; departing = true; started = now
      // Fade the visible text composite together if a step ends during a crossfade.
      transition = animate(reveal, { fade: { to: 0, delay: 85, duration: 155, ease: 'outCubic' },
        leader: { to: 0, delay: 35, duration: 145, ease: 'inCubic' }, point: { to: 0, duration: 90, ease: 'outCubic' },
        lift: { to: -3, delay: 85, duration: 155, ease: 'inCubic' }, autoplay: false })
    },
    resume(now = performance.now()) {
      sample(now, true); transition?.cancel(); departing = false; started = now
      transition = animate(reveal, { value: { to: 1, duration: 230 }, fade: { to: 1, duration: 230 }, leader: { to: 1, duration: 210 },
        point: { to: 1, delay: 60, duration: 140 }, lift: { to: 0, duration: 230 }, ease: 'outCubic', autoplay: false })
    },
    advance(now: number, from: CuePoint) { sample(now, true); if (pose) { pose.from = { ...from }; draw(pose) } },
    settle,
    update({ text, detail, sideBySide = false, kind, hasTarget = false, angle, from, view, occupied, font, locale, fontVersion = 0, motion = false, now = performance.now(), entranceDelay = 0 }: {
      text: string; detail?: string; sideBySide?: boolean; kind: 'tap' | 'drag' | 'rotate'; hasTarget?: boolean; angle: number; from: CuePoint;
      view: { width: number; height: number }; occupied: CueBox[]; font: string; locale: string; fontVersion?: number; motion?: boolean; now?: number; entranceDelay?: number
    }, camera: THREE.Camera): CueBox {
      sample(now, motion)
      const compactView = view.height < 280
      const maxWidth = Math.max(76, Math.min(compactView ? 212 : 248, view.width - 24)), ratio = Math.min(window.devicePixelRatio || 1, 2)
      let heading = lastHeading
      if (kind !== 'drag') {
        heading = 0
      } else {
        const delta = Number.isFinite(lastHeading) ? Math.abs((((angle - lastHeading) % 360) + 540) % 360 - 180) : Infinity
        if (delta >= 7.5) {
          const snapped = (((Math.round(angle / 10) * 10) % 360) + 540) % 360 - 180
          heading = snapped === -180 ? 180 : snapped
        }
      }
      lastHeading = heading
      // A mixed rotation/drag step can have two cards and three markers
      // down the middle of the stage. Keep the space over the handle clear.
      const sideWidth = sideBySide && !compactView
        ? Math.min(maxWidth, Math.max(132, Math.floor(view.width / 2) - 36)) : maxWidth
      const next = JSON.stringify([text, detail, kind, hasTarget, heading, maxWidth, sideWidth, sideWidth < maxWidth ? view.height : 0, font, locale, ratio, fontVersion])
      const nextContent = JSON.stringify([text, detail, kind, locale])
      if (next !== key) {
        if (nextContent !== contentKey) {
          const initial = !map
          transition?.cancel(); releaseRetiring()
          if (map && motion && material.opacity > .05) {
            const sprite = board.clone(); sprite.material = material.clone()
            sprite.geometry = board.geometry
            if (backdrop) applyCueGlass(sprite.material, backdrop, glassSize.clone())
            sprite.name = 'interaction-cue-retiring'; sprite.renderOrder = 1000; sprite.raycast = () => {}
            parent.add(sprite)
            retiring = { sprite, origin: sprite.position.clone(), opacity: material.opacity }
          } else map?.dispose()
          map = undefined
          if (motion) {
            const delay = initial ? entranceDelay : 0
            started = now + delay; departing = false; reveal.fade = 1; layoutFrom = initial ? undefined : pose?.box
            // Crisp warm fade-in (~230ms) keeps mobile affordance immediate without a blank delay.
            transition = animate(reveal, { value: { from: 0, to: 1, duration: 230 },
              leader: { from: initial ? 0 : reveal.leader, to: 1, delay: initial ? 70 : 0, duration: 240 },
              point: { from: initial ? 0 : reveal.point, to: 1, delay: initial ? 210 : 0, duration: 150 },
              lift: { from: initial ? 5 : reveal.lift, to: 0, duration: 230 }, ease: 'outCubic', autoplay: false })
          } else settle()
          contentKey = nextContent
        }
        key = next
        // The previous texture may still be fading out: never repaint its canvas.
        const image = document.createElement('canvas')
        const ink = typeof CanvasRenderingContext2D === 'undefined' ? null : image.getContext('2d')
        const size = 14, lineHeight = 20
        const measure = (value: string) => ink?.measureText(value).width ?? graphemes(value).length * size * .75
        const detailMeasure = (value: string) => ink?.measureText(value).width ?? graphemes(value).length * 8
        function fit(limit: number) {
          if (ink) ink.font = `500 ${size}px ${font}`
          const lines = wrap(text, limit - 64, measure, locale)
          width = detail ? limit : Math.min(limit, Math.max(104, Math.ceil(Math.max(...lines.map(measure))) + 64))
          if (ink) ink.font = `500 11px ${font}`
          const details = detail ? wrap(detail, width - 32, detailMeasure, locale) : []
          const mainHeight = Math.max(24, lines.length * lineHeight)
          height = mainHeight + 28 + (details.length ? 8 + details.length * 16 : 0)
          return { lines, details, mainHeight }
        }
        const column = fit(sideWidth)
        // Retain the usual width for translations too tall for a column.
        const { lines, details, mainHeight } = sideWidth < maxWidth && height > view.height - 20 ? fit(maxWidth) : column
        const mainCenter = 14 + mainHeight / 2
        glassSize.set(width, height)
        image.width = Math.ceil(width * ratio); image.height = Math.ceil(height * ratio)
        if (ink) {
          ink.setTransform(ratio, 0, 0, ratio, 0, 0)
          ink.clearRect(0, 0, width, height)
          const surface = ink.createLinearGradient(0, 4, 0, height - 4)
          surface.addColorStop(0, '#fffdf73d'); surface.addColorStop(.5, '#fffaf02e'); surface.addColorStop(1, '#f9f0e322')
          ink.shadowColor = '#8d757814'; ink.shadowBlur = 4; ink.shadowOffsetY = 1
          ink.beginPath(); ink.roundRect(4, 4, width - 8, height - 8, 14)
          ink.fillStyle = surface; ink.fill(); ink.shadowColor = 'transparent'
          const edge = ink.createLinearGradient(0, 4, width * .25, height - 4)
          edge.addColorStop(0, '#fffdf8cc'); edge.addColorStop(.5, '#f9eedc85'); edge.addColorStop(1, '#d8bc8e5c')
          ink.lineWidth = .95; ink.strokeStyle = edge; ink.stroke()
          ink.save(); ink.translate(28, mainCenter); ink.lineCap = 'round'; ink.lineJoin = 'round'
          if (kind === 'drag' && hasTarget) {
            ink.rotate(heading * Math.PI / 180)
            ink.strokeStyle = '#0b8779'; ink.lineWidth = 1.65; ink.beginPath()
            ink.moveTo(-4.2, 0); ink.lineTo(8.5, 0); ink.moveTo(3.5, -4.8); ink.lineTo(8.5, 0); ink.lineTo(3.5, 4.8); ink.stroke()
            ink.beginPath(); ink.arc(-6.8, 0, 2.7, 0, Math.PI * 2)
            ink.fillStyle = '#f47e42'; ink.fill()
            ink.lineWidth = 1.0; ink.strokeStyle = '#4a2410cc'; ink.stroke()
          } else {
            ink.strokeStyle = '#6e5148'; ink.lineWidth = 1.5; ink.beginPath()
            if (kind === 'drag') {
              ink.rotate(heading * Math.PI / 180); ink.moveTo(-8, 0); ink.lineTo(8, 0); ink.moveTo(3, -5); ink.lineTo(8, 0); ink.lineTo(3, 5)
            } else if (kind === 'tap') {
              ink.arc(0, 0, 4, 0, Math.PI * 2)
              for (const [x, y] of [[0,-10],[10,0],[0,10],[-10,0]]) { ink.moveTo(x*.7, y*.7); ink.lineTo(x, y) }
            } else {
              ink.arc(0, 0, 8, .3, Math.PI*1.85); ink.moveTo(8, -7); ink.lineTo(8, -1); ink.lineTo(2, -2)
            }
            ink.stroke()
          }
          ink.restore()
          // Canvas 'top' includes font leading. Center the visible glyph bounds,
          // not the font em box, on the same row center as the gesture symbol.
          const centeredText = (line: string, x: number, center: number) => {
            const metrics = ink.measureText(line)
            const ascent = metrics.actualBoundingBoxAscent, descent = metrics.actualBoundingBoxDescent
            ink.fillText(line, x, center + (Number.isFinite(ascent + descent) ? (ascent - descent) / 2 : size * .3))
          }
          ink.textBaseline = 'alphabetic'; ink.fillStyle = '#382924'; ink.font = `500 ${size}px ${font}`
          lines.forEach((line, i) => centeredText(line, 48, mainCenter + (i - (lines.length - 1) / 2) * lineHeight))
          ink.fillStyle = '#65524b'; ink.font = `400 11px ${font}`
          details.forEach((line, i) => centeredText(line, 16, 14 + mainHeight + 8 + (i + .5) * 16))
        }
        map?.dispose()
        map = new THREE.CanvasTexture(image)
        map.colorSpace = THREE.SRGBColorSpace; map.minFilter = THREE.LinearFilter; map.generateMipmaps = false
        material.map = map; material.needsUpdate = true
      }
      sample(now, motion)
      // Keep the board well away from the manipulation point. Short canvases
      // use the farthest feasible candidate without pushing text offscreen.
      const gap = Math.max(view.height < 280 ? 52 : 76, Math.min(110, view.height * .16)), inset = 10
      const options = [
        { x: from.x - width - gap, y: from.y - height - gap },
        { x: from.x + gap, y: from.y - height - gap },
        { x: from.x - width / 2, y: from.y - height - gap },
        { x: from.x - width / 2, y: from.y + gap },
        { x: from.x - width - gap, y: from.y - height / 2 },
        { x: from.x + gap, y: from.y - height / 2 },
      ].map(box => ({ x: Math.max(inset, Math.min(view.width - width - inset, box.x)),
        y: Math.max(inset, Math.min(view.height - height - inset, box.y)), width, height }))
      const score = (box: CueBox, index: number) => {
        const distance = Math.hypot(Math.max(box.x - from.x, 0, from.x - box.x - width),
          Math.max(box.y - from.y, 0, from.y - box.y - height))
        return occupied.reduce((total, other) => total + overlap(box, other) * 50, 0) +
          Math.max(0, gap - distance) * 100 + Math.abs(distance - gap) * .5 + index * 4 +
          (previous ? Math.hypot(box.x - previous.x, box.y - previous.y) * .12 : 0)
      }
      let box = options.map((box, i) => ({ box, score: score(box, i) })).sort((a,b) => a.score-b.score)[0].box
      if (layoutFrom && transition) {
        const to = box, t = reveal.value
        box = { x: THREE.MathUtils.lerp(layoutFrom.x, to.x, t), y: THREE.MathUtils.lerp(layoutFrom.y, to.y, t),
          width: THREE.MathUtils.lerp(layoutFrom.width, to.width, t), height: THREE.MathUtils.lerp(layoutFrom.height, to.height, t) }
      }
      previous = box
      pose = { box, from: { ...from }, view: { width: view.width, height: view.height }, camera }; draw(pose)
      return box
    },
    dispose() { settle(); board.removeFromParent(); leader.removeFromParent(); map?.dispose(); material.dispose(); board.geometry.dispose(); geometry.dispose(); lineMaterial.dispose() },
  }
}
