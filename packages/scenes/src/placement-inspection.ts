import { isInteractionB } from '@wbr/shared/interaction-variant'
import * as THREE from 'three'
import { bindSceneAttribute, sceneProductCopy, sceneTemplate } from './scene-localization'
import { setSafeText } from './procedural-kit'
import type { createPosePlacement } from './pose-placement'

const COPY = {
  hint: '单指拖动拿放；双指拖动可转动查看。',
  help: '双指拖动可转动查看。',
  helperAction: '双指拖动物品转动查看；点按辅助按钮继续操作。',
}

/** Input instructions describe product controls, never a required ritual turn. */
export function setPlacementInspectionHelp(element: HTMLElement, enabled: boolean) {
  if (enabled) {
    element.dataset.placementInspection = 'true'
    bindSceneAttribute(element, 'title', isInteractionB() ? COPY.helperAction : COPY.help)
  } else delete element.dataset.placementInspection
}

/** Both instructions are complete sentences. Their order and spacing belong to the locale. */
export function placementSentences(first: string, second: string) {
  return sceneTemplate('{first}{second}', { first: sceneProductCopy(first), second: sceneProductCopy(second) })
}

export function setPlacementHint(element: HTMLElement, source: string, enabled: boolean, safe: (value: string) => void) {
  setPlacementInspectionHelp(element, enabled)
  setSafeText(element, enabled ? placementSentences(source, COPY.hint) : source, safe)
}

/** Reuses the existing accessible auxiliary action: Enter places; arrow keys
 * inspect without committing. No additional mandatory mode or button is added. */
export function addKeyboardPlacementInspection(
  button: HTMLButtonElement, canvas: HTMLCanvasElement, camera: THREE.Camera,
  model: { targets: THREE.Object3D[]; anchors?: (THREE.Vector3 | [number,number,number])[] },
  placement: Pick<ReturnType<typeof createPosePlacement>,'begin'|'rotate'|'release'>,
  options: { isActive(): boolean; step(): number; prepare(): boolean; reset(): void; rotate?(yaw:number,pitch:number):void },
) {
  bindSceneAttribute(button, 'title', COPY.helperAction)
  const keydown = (event: KeyboardEvent) => {
    if (!options.isActive() || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === 'Escape') { event.preventDefault(); options.reset(); return }
    const turns: Record<string, [number,number]> = { ArrowLeft: [-.2,0], ArrowRight: [.2,0], ArrowUp: [0,-.2], ArrowDown: [0,.2] }
    const turn = turns[event.key]; if (!turn) return
    event.preventDefault()
    if (!options.prepare() || !options.isActive()) return
    const step = options.step(), target = model.targets[step]; if (!target) return
    const anchor = model.anchors?.[step], point = anchor instanceof THREE.Vector3 ? anchor.clone() : new THREE.Vector3(...(anchor ?? [0,0,0]))
    target.updateWorldMatrix(true,false); camera.updateWorldMatrix(true,false)
    target.localToWorld(point).project(camera)
    const rect = canvas.getBoundingClientRect()
    if (placement.begin(step,rect.left+(point.x+1)*rect.width/2,rect.top+(1-point.y)*rect.height/2)) {
      if(options.rotate)options.rotate(...turn);else placement.rotate(...turn)
      placement.release()
    }
  }
  button.addEventListener('keydown',keydown)
  return () => button.removeEventListener('keydown',keydown)
}
