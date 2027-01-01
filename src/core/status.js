// What the app says about being on or paused, and when it says it. Kept free of Electron, like
// state.js, so `node --test` can drive it with a fake clock.
const MESSAGE_MS = 2000
// How long a held key takes to repeat, plus a margin. delay is the Windows setting: 0 to 3, 250 ms a step.
const heldMs = delay => 250 * (delay + 1) + 100

// hasKey: false when another program holds the shortcut, so the message never names a dead key.
function statusOf(enabled, hasKey) {
  return enabled
    ? { on: true, title: 'Endrot is on', detail: 'Shows while Claude works',
      tooltip: 'Endrot: on', state: 'On', action: 'Pause' }
    : { on: false, title: 'Endrot is paused',
      detail: hasKey ? 'Ctrl+Alt+F to resume' : 'Right-click the tray icon to resume',
      tooltip: 'Endrot: paused', state: 'Paused', action: 'Resume' }
}

const keyTaken = enabled => ({ on: enabled, title: 'Ctrl+Alt+F is used by another app',
  detail: `Right-click the tray icon to ${enabled ? 'pause' : 'resume'}` })

// A new message replaces the one showing and gets its own full time.
function createToast(ui, schedule) {
  let cancel = null
  return {
    show(message, ms = MESSAGE_MS) {
      if (cancel) cancel()
      ui.show(message)
      cancel = schedule(ui.hide, ms)
    },
  }
}

// Holding the key down is one press: every repeat restarts the wait, so only letting go ends it.
function createPress(act, now, wait = heldMs(1)) {
  let last = -Infinity
  return () => {
    const at = now()
    const held = at - last < wait
    last = at
    if (!held) act()
  }
}

module.exports = { statusOf, keyTaken, createToast, createPress, heldMs }
