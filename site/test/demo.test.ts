// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { runPrompt } from '../src/demo'

const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html')
const mount = () => {
  document.body.innerHTML = page.querySelector('#demo')!.outerHTML
  return document.querySelector<HTMLElement>('#demo')!
}

describe('live demo', () => {
  it('opens the panel while the agent works and closes it when it needs you', async () => {
    const root = mount()
    const open: boolean[] = []
    await runPrompt(root, 'fix the bug', async () => { open.push(root.classList.contains('open')) })
    expect(open).toContain(true)
    expect(root.classList.contains('open')).toBe(false)
    expect(root.querySelector('.log')!.textContent).toContain('> fix the bug')
    expect(root.querySelector('.log')!.textContent).toContain('needs you')
  })
  it('shows typed text as text, never as HTML', async () => {
    const root = mount()
    await runPrompt(root, '<img src=x>', async () => {})
    expect(root.querySelector('.log img')).toBeNull()
  })
  it('ignores a second prompt while one is running', async () => {
    const root = mount()
    let go!: () => void
    const gate = new Promise<void>(r => (go = r))
    const first = runPrompt(root, 'one', () => gate)
    await runPrompt(root, 'two', async () => {})
    go(); await first
    expect(root.querySelector('.log')!.textContent).not.toContain('two')
  })
})
