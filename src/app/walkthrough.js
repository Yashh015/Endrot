// The hands-on walkthrough in the app window. On its practice cards that window stands in for Claude,
// so the panel and the side bar come out beside it. The rules are in core/onboarding.js.
const { WebContentsView } = require('electron')
const { STEPS, pausePractice, practises } = require('../core/onboarding')
const { openPage } = require('./pages')
const { SLIDE_MS } = require('./panel')

const NO_LOGIN = ['youtube', 'telegram'] // worth showing before we see a login: one needs none, the other's can't be seen

// resume() un-pauses the app; recount() works out again whether Claude counts as in front.
function createWalkthrough({ prefs, save, companion, panel, views, logins, appWindow, layout, resume, recount, showTab, changed }) {
  let demoRunning = false
  let demoSeen = false
  let pauseCount = 0
  let picked = ''
  const card = () => prefs.step
  const onPracticeCard = () => practises(card())
  const practising = () => appWindow.isUp() && onPracticeCard()
  const ready = name => logins().includes(name) || (picked === name && NO_LOGIN.includes(name) && !views.isSlow(name))

  // The sample feed: over the real one during a pretend task, while there is only a login page to show.
  let sample = null
  let sampleTimer = null
  const makeSample = () => {
    if (sample || logins().length || ready(views.current())) return
    sample = new WebContentsView()
    sample.setBackgroundColor('#1f1f1f')
    openPage(sample.webContents, 'sample.html')
  }
  // After the slide, or the feed behind it flashes past on the way out.
  const clearSample = () => {
    clearTimeout(sampleTimer)
    sampleTimer = setTimeout(() => {
      if (!sample || panel.win.isDestroyed()) return
      panel.win.contentView.removeChildView(sample)
      if (card() === 'demo') return
      sample.webContents.close()
      sample = null
    }, SLIDE_MS + 50)
  }

  // The app window steps left if the panel would come out over it.
  const makeRoom = () => {
    if (!practising()) return
    if (card() === 'demo') makeSample()
    const win = appWindow.get()
    const area = panel.workArea()
    const at = win.getBounds()
    if (at.x + at.width <= panel.left() || at.x >= panel.right() || at.y >= area.y + area.height) return
    if (win.isMaximized()) win.unmaximize()
    const now = win.getBounds()
    win.setBounds({ ...now, x: Math.max(area.x, Math.min(now.x, panel.left() - now.width)) })
  }

  return {
    practising, makeRoom,
    layout: area => sample?.setBounds(area),
    state: () => ({ step: card(), demoRunning, demoSeen, pauseCount, picked, worked: prefs.worked === true }),

    setStep(step) {
      if (!STEPS.includes(step)) return
      if (onPracticeCard()) companion.close()
      if (card() === 'pause' || step === 'pause') resume() // setup must never leave the app silently paused
      prefs.step = step
      if (step === 'demo') demoSeen = false
      if (step === 'pause') pauseCount = 0
      if (step === 'feed') picked = ''
      if (step === 'first') prefs.worked = false
      save()
      clearSample()
      makeRoom()
      // No window changed places, so Windows says nothing: work out again who counts as Claude.
      if (appWindow.isFocused()) recount(practising())
      changed()
    },

    // The pretend task.
    demo() {
      if (card() !== 'demo' || demoRunning) return
      if (logins().length && !ready(views.current())) showTab(logins()[0])
      if (!companion.demo()) return
      demoRunning = true
      clearTimeout(sampleTimer)
      if (!ready(views.current())) {
        makeSample()
        if (sample) panel.win.contentView.addChildView(sample) // last, so on top of the feed
        layout()
      }
      changed()
    },
    demoDone() {
      demoRunning = false
      demoSeen = true
      clearSample()
      changed()
    },

    pick(name) {
      if (!views.has(name)) return
      picked = name
      showTab(name)
      companion.open()
      changed()
    },
    paused(on) { if (card() === 'pause') pauseCount = pausePractice(pauseCount, on) },
    cameByItself() {
      if (card() !== 'first') return
      prefs.worked = true
      save()
      changed()
    },

    // The app window went away mid-practice: put everything back as it was.
    stop() {
      if (!onPracticeCard()) return
      companion.close()
      if (card() !== 'pause') return
      const finished = pauseCount === 2
      resume()
      if (!finished) pauseCount = 0
      changed()
    },
  }
}

module.exports = { createWalkthrough }
