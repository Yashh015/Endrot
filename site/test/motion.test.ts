// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { highlightNav } from '../src/motion'

type IO = typeof IntersectionObserver
function fakeIO() {
  let cb!: IntersectionObserverCallback
  const Ctor = function (c: IntersectionObserverCallback) { cb = c; return { observe() {}, disconnect() {}, unobserve() {} } } as unknown as IO
  return { Ctor, fire: (...els: [Element, boolean][]) => cb(els.map(([target, isIntersecting]) => ({ target, isIntersecting }) as IntersectionObserverEntry), {} as IntersectionObserver) }
}
describe('highlightNav', () => {
  it('marks the link whose section is visible', () => {
    document.body.innerHTML = '<a href="#a"></a><a href="#b"></a><section id="a"></section><section id="b"></section>'
    const links = [...document.querySelectorAll('a')], secs = [...document.querySelectorAll('section')] as HTMLElement[]
    const io = fakeIO()
    highlightNav(links, secs, io.Ctor)
    io.fire([secs[1], true])
    expect(links[1].getAttribute('aria-current')).toBe('true')
    expect(links[0].hasAttribute('aria-current')).toBe(false)
  })
})
