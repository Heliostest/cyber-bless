// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { configureLocale, message, SUPPORTED_LOCALES, translate } from '@wbr/i18n'
import { Gallery } from './pages/Gallery'
import { Playground } from './pages/Playground'
import { useDeveloperLocale } from './locale'
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

afterEach(() => { configureLocale('zh-Hans'); document.body.replaceChildren() })
it.each(SUPPORTED_LOCALES)('localizes gesture names and preserves gesture identifiers in %s', locale => {
  configureLocale(locale)
  const gestures = ['drag', 'tilt', 'spin', 'gyro', 'wishWrite']
  const labels = gestures.map(name => message(`developer.gesture.${name}`))
  function page(path: string) {
    const host = document.createElement('div')
    host.innerHTML = renderToStaticMarkup(<MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/playground/:gesture" element={<Playground />} />
      </Routes>
    </MemoryRouter>)
    return host
  }
  const gallery = page('/gallery'), playground = page('/playground/wishWrite')
  for (const host of [gallery, playground]) {
    const links = Array.from(host.querySelectorAll('a[href^="/playground/"]'))
    expect(links.map(a => [a.getAttribute('href'), a.textContent])).toEqual(
      gestures.map((name, i) => [`/playground/${name}`, labels[i]]))
  }
  expect(gallery.querySelector('.gallery-card-meta')?.textContent).toContain(labels[0])
  expect(playground.querySelector('.playground-stage')?.getAttribute('data-gesture')).toBe('wishWrite')
  const unknown = page('/playground/unknown')
  expect(unknown.querySelector('p')?.textContent).toBe(translate('可用：{gestures}', { gestures: labels.join(' · ') }))
  expect(unknown.querySelector('a[href="/playground/drag"]')?.textContent).toBe(message('developer.Playground.1a97b159'))
})

it('updates a mounted developer route without replacing its draft input', async () => {
  configureLocale('zh-Hans')
  const host = document.createElement('div'); document.body.append(host)
  function Probe() { const locale = useDeveloperLocale(); return <><p>{locale}</p><input defaultValue="写好了" /></> }
  const root = createRoot(host)
  await act(() => { root.render(<Probe />) })
  const input = host.querySelector('input')!; input.focus(); input.setSelectionRange(1, 2)
  await act(() => { configureLocale('en') })
  expect(host.querySelector('p')?.textContent).toBe('en')
  expect(host.querySelector('input')).toBe(input)
  expect(input.value).toBe('写好了'); expect(input.selectionStart).toBe(1)
  await act(() => { root.unmount() })
})
