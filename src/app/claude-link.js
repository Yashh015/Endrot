// Whether Claude can reach the app, and the Connect and Disconnect buttons. Our hooks go into Claude's
// settings, so nobody has to type commands. The plugin does the same job, so with it on there is
// nothing to add.
const { install, linked, remove, update } = require('./install-hooks')

function createClaudeLink({ changed }) {
  update()
  let link = linked()
  let heard = false // Claude reached us this run, however it was set up
  let cutOff = false // you disconnected: chats still open keep the old hooks for a while
  let failed = false
  const check = () => { link = linked(); changed() }

  return {
    check,
    heard() { if (!heard && !cutOff) { heard = true; changed() } },
    connect(on) {
      failed = false
      heard = false
      cutOff = !on
      try { if (!on) remove(); else if (!linked().plugin) install() } catch { failed = true }
      check()
    },
    state: () => ({ connected: link.hooks || link.plugin || heard, canDisconnect: link.hooks, connectError: failed }),
  }
}

module.exports = { createClaudeLink }
