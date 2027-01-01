type Sleep = (ms: number) => Promise<void>
const wait: Sleep = ms => new Promise(r => setTimeout(r, ms))
const running = new WeakSet<HTMLElement>()

// One pretend agent turn: prompt in, panel slides in, agent asks for you, panel steps aside.
export async function runPrompt(root: HTMLElement, prompt: string, sleep: Sleep = wait): Promise<void> {
  if (running.has(root)) return
  running.add(root)
  const log = root.querySelector<HTMLElement>('.log')!
  const status = root.querySelector<HTMLElement>('.status')!
  const line = (text: string, cls = '') => {
    const p = document.createElement('p')
    p.className = cls
    p.textContent = text
    log.append(p)
  }
  log.replaceChildren()
  line('> ' + prompt, 'you')
  status.textContent = 'Working…'
  await sleep(500)
  root.classList.add('open')
  for (const step of ['Reading your files', 'Editing the code', 'Running the tests']) {
    await sleep(1300)
    line('● ' + step)
  }
  await sleep(1300)
  line('Your agent needs you: allow this command?', 'ask')
  status.textContent = 'Needs you'
  root.classList.remove('open')
  await sleep(2500)
  running.delete(root)
}

// Plays a sample on a loop while on screen, until the visitor takes over.
export function startLiveDemo(root: HTMLElement, reduced: boolean): void {
  const form = root.querySelector('form')!
  const input = form.querySelector('input')!
  let touched = false
  let visible = false
  let looping = false
  input.addEventListener('focus', () => (touched = true))
  form.addEventListener('submit', e => {
    e.preventDefault()
    touched = true
    const text = input.value.trim()
    if (!text || running.has(root)) return // keep the text if a turn is still playing
    input.value = ''
    runPrompt(root, text)
  })
  if (reduced) return
  new IntersectionObserver(async ([entry]) => {
    visible = entry.isIntersecting
    if (looping) return
    looping = true
    while (visible && !touched && !running.has(root)) await runPrompt(root, 'add dark mode to my app')
    looping = false
  }, { threshold: 0.4 }).observe(root)
}
