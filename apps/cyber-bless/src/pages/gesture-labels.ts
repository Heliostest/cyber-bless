import { translate as tr } from '@wbr/i18n'
import type { GestureKind } from '@wbr/shared'

const COPY: Record<GestureKind, string> = {
  drag: '拖动',
  tilt: '倾斜',
  spin: '旋转',
  gyro: '陀螺仪',
  wishWrite: '写心愿',
}

export const GESTURES = Object.keys(COPY) as GestureKind[]
export const gestureLabel = (gesture: GestureKind) => tr(COPY[gesture])
