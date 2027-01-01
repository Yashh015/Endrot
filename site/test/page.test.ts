// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'

const doc = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html')

describe('landing page', () => {
  it('is only the first section, with no menu', () => {
    expect([...doc.querySelectorAll('main > section')].map(s => s.id)).toEqual(['home'])
    expect(doc.querySelector('nav')).toBeNull()
  })
  it('shows the logo by the name and on the tab', () => {
    expect(doc.querySelector('.word img')?.getAttribute('src')).toBe('/logo.svg')
    expect(doc.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('/logo.svg')
  })
  it('links the repository just before the download', () => {
    const links = [...doc.querySelectorAll('.links a')].map(a => [a.textContent!.trim(), a.getAttribute('href')])
    expect(links).toEqual([
      ['GitHub', 'https://github.com/Yashh015/Endrot'],
      ['Download', 'https://github.com/Yashh015/Endrot/releases/latest'],
    ])
  })
  it('has the 5 socials', () => {
    const labels = [...doc.querySelectorAll('.chip')].map(a => a.getAttribute('aria-label'))
    expect(labels).toEqual(['X', 'Instagram', 'YouTube', 'Reddit', 'Telegram'])
  })
  it('has the exact tagline', () => {
    expect(doc.body.textContent).toContain('Works in Claude Code. Windows only. Free.')
  })
  it('links privacy in the footer', () => {
    expect(doc.querySelector('footer a[href="privacy.html"]')).not.toBeNull()
  })
})
