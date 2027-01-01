// Where Claude's hooks knock: a tiny server only this PC can reach. It hears one word (prompt, stop or
// attention) and answers with nothing.
const http = require('http')
const { isHook } = require('../core/guard')

const HOOKS = new Set(['prompt', 'stop', 'attention']) // the three Claude sends

function startHookServer({ port, onHook, onError }) {
  const server = http.createServer((req, res) => {
    const name = req.url.slice(1)
    if (HOOKS.has(name) && isHook(req, server.address().port)) onHook(name)
    res.writeHead(204).end() // no body: a hook's output could reach Claude's context
  })
  return server.on('error', onError).listen(port, '127.0.0.1')
}

module.exports = { startHookServer }
