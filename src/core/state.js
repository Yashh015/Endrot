// Show/hide rules for the feed panel. Kept free of Electron so `node --test`
// can drive it with a fake clock.
const SHOW_DELAY = 5000 // quick-reply guard: a reply faster than this never shows the feed
const HIDE_DELAY = 2000 // the banner stays this long before the panel goes
const SNOOZE = 5000 // the banner's "5 more s" button
const DEMO = 4000 // the walkthrough's pretend task
const IDLE_POLL = 1000 // while you are still at the keyboard (planning), re-check this often

function createCompanion(ui, schedule) {
  let shown = false
  let present = true // Claude (or the panel) is the window in front; away, the panel steps out of sight
  let enabled = true
  let showTimer = null
  let hideTimer = null
  let demoTimer = null
  let demoing = false
  let auto = false // Claude's own task opened it, and you haven't seen it yet
  const cancel = t => { if (t) t(); return null }
  const changed = () => { if (ui.changed) ui.changed() } // the side bar comes and goes with this

  // ui.show() is also how a re-prompt clears the banner, so it may run while shown.
  function show() {
    showTimer = cancel(showTimer)
    hideTimer = cancel(hideTimer)
    shown = true
    if (present) ui.show()
    changed()
  }

  function hide() {
    auto = false
    showTimer = cancel(showTimer)
    hideTimer = cancel(hideTimer)
    demoTimer = cancel(demoTimer)
    if (shown) { shown = false; if (present) ui.hide() }
    if (demoing) { demoing = false; if (ui.demoDone) ui.demoDone() }
    changed()
  }

  function seen() {
    if (!auto || !present) return
    auto = false
    if (ui.cameByItself) ui.cameByItself()
  }

  // Claude is still working past the guard; wait until you have stepped away too.
  function showWhenIdle() {
    if (!ui.isIdle || ui.isIdle()) { show(); auto = true; seen() }
    else showTimer = schedule(showWhenIdle, IDLE_POLL)
  }

  // Any session finishing or asking hides the feed, so no per-session count is kept.
  function handBack(kind) {
    showTimer = cancel(showTimer)
    if (!shown || hideTimer) return // hidden already, or already handing back: idle and repeat alerts change nothing
    ui.alert(kind)
    hideTimer = schedule(hide, HIDE_DELAY)
  }

  return {
    event(name) {
      if (name === 'prompt') {
        // A real task while the pretend one says goodbye keeps the panel out, so the practice ends here.
        if (demoing && hideTimer) { demoing = false; if (ui.demoDone) ui.demoDone() }
        if (shown) show()
        else if (enabled && !showTimer) showTimer = schedule(showWhenIdle, SHOW_DELAY)
      } else if (name === 'stop') handBack('done')
      else if (name === 'attention') handBack('attention')
      // No 'end': any chat closing anywhere used to slam the panel shut mid-scroll; 'stop' covers it.
    },
    // Ctrl+Q, the bar's buttons and the first-run panel only ever act beside Claude: away from it
    // the panel is never put over another app.
    open() { if (present) show() },
    close: hide,
    // The walkthrough's pretend task: out at once, then the same chime and exit as a real one.
    // Says whether it started: like open(), it only ever acts beside Claude.
    demo() {
      if (!present) return false
      demoing = true
      show()
      demoTimer = cancel(demoTimer)
      demoTimer = schedule(() => handBack('done'), DEMO)
      return true
    },
    toggleOpen() { shown && present ? hide() : this.open() },
    snooze() {
      if (hideTimer) { cancel(hideTimer); hideTimer = schedule(hide, SNOOZE) }
    },
    // Leaving Claude only hides the panel from view: `shown` is kept, so coming back
    // brings it back, and the done/needs-you chime still plays while you are elsewhere.
    setPresent(now) {
      if (now === present) return
      present = now
      // leave/back move with Claude's own animation; the slide is for the panel's own comings and goings.
      if (shown) now ? (ui.back || ui.show)() : (ui.leave || ui.hide)()
      seen()
      changed()
    },
    toggleEnabled() {
      enabled = !enabled
      if (!enabled) hide()
      return enabled
    },
    isEnabled: () => enabled,
    // The side bar stands in for the panel: beside Claude, while the panel is away.
    handleVisible: () => present && !shown,
  }
}

module.exports = { createCompanion }
