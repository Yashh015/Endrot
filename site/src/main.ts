import { copySetup } from './setup'

document.querySelectorAll<HTMLButtonElement>('[data-copy-setup]').forEach(b => b.addEventListener('click', () => copySetup(b)))
import { highlightNav } from './motion'
import { startLiveDemo } from './demo'

const demo = document.querySelector<HTMLElement>('#demo')
if (demo) startLiveDemo(demo, matchMedia('(prefers-reduced-motion: reduce)').matches)
highlightNav([...document.querySelectorAll<HTMLAnchorElement>('nav a')], [...document.querySelectorAll<HTMLElement>('main > section')])
