type IOCtor = typeof IntersectionObserver

export function highlightNav(links: HTMLAnchorElement[], sections: HTMLElement[], IO: IOCtor = IntersectionObserver): void {
  const io = new IO(es => es.forEach(e => {
    if (!e.isIntersecting) return
    links.forEach(l => (l.getAttribute('href') === '#' + e.target.id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')))
  }), { rootMargin: '-45% 0px -50% 0px' })
  sections.forEach(s => io.observe(s))
}
