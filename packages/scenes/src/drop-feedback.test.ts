// @vitest-environment jsdom
import { setInteractionVariant } from '@wbr/shared/interaction-variant'
import { expect, it, vi } from 'vitest'
import { createDropFeedback } from './drop-feedback'

it('previews a ready drop, restores its own hint and never overwrites a new scene hint', () => {
  const hint = document.createElement('div'), safe = vi.fn()
  hint.textContent = '把木勺放上展托。'
  const feedback = createDropFeedback(hint, safe)
  feedback.setReady(true)
  expect(hint.textContent).toContain('可以松手'); expect(hint.dataset.dropReady).toBe('true')
  feedback.clear(); expect(hint.textContent).toBe('把木勺放上展托。')
  feedback.setReady(true); hint.textContent = '木勺正轻轻落稳。'
  feedback.clear(); expect(hint.textContent).toBe('木勺正轻轻落稳。')
  feedback.dispose(); expect(hint.dataset.dropReady).toBeUndefined()
})

it('B signals arrival once without announcing a release for a same-sample auto-placement', async () => {
  setInteractionVariant('B')
  const hint = document.createElement('div'), feedback = createDropFeedback(hint, () => {})
  const reached = vi.fn()
  hint.addEventListener('scene:drop-ready', reached)
  try {
    hint.textContent = 'Place'
    feedback.setReady(true); feedback.setReady(true)
    expect(hint.textContent).toBe('Place')
    feedback.clear()
    await Promise.resolve()
    expect(reached).toHaveBeenCalledOnce()
    expect(hint.textContent).toBe('Place')
    feedback.setReady(true)
    await Promise.resolve()
    expect(hint.dataset.dropReady).toBe('true')
    expect(hint.textContent).toContain('可以松手')
    feedback.clear()
    expect(hint.textContent).toBe('Place')
  } finally { feedback.dispose(); setInteractionVariant('A') }
})
