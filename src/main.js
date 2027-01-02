import { createStage } from './stage.js'
import { arrive, isOn, press, setSound } from './sound.js'

const root = document.documentElement
const $ = (id) => document.getElementById(id)
const canvas = $('stage')
const stops = [...document.querySelectorAll('[data-stop]')]
const sheets = [...document.querySelectorAll('.sheets a')]
const navLinks = [...document.querySelectorAll('.nav nav a')]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const flowing = matchMedia('(max-width: 63.99rem), (orientation: portrait)')
const sideways = matchMedia('(orientation: landscape)')

let resting = 0
let tops = []
let heights = []
let cover = [0, 0]
let screen = innerHeight
let stop = 0
let visible = true
let moving = !reduced.matches
let running = false
let last = 0
let slow = 0
let stage = null
try {
  stage = createStage(canvas)
} catch (error) {
  console.info('Showing the still picture instead of the live glass.', error.message)
}

/* Tell the glass where each project's text begins, so that it never sits underneath. */
const firstLines = [...document.querySelectorAll('.copy > :first-child')]
function makeRoom() {
  stage?.setRooms(firstLines.map((e) => e.offsetTop))
  wake()
}

/* Project controls. They work with or without the live glass. */
const chosen = []
const set = (i, value) => { chosen[i] = value; stage?.setValue(i, value) }

function segments(selector, choose, start = 0) {
  const buttons = [...document.querySelectorAll(selector)]
  const group = buttons[0].parentElement
  group.style.setProperty('--count', buttons.length)
  group.style.setProperty('--at', start)
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)))
    group.style.setProperty('--at', i)
    choose(i)
    press()
    makeRoom()
  }))
}

const tiles = []
const showTile = (i, n) => { tiles[i] = n; stage?.setTile(i, n) }

// Questions put to the assistant, its recorded answers, and the pages they came from.
const PAPERS = [
  ['Which African country has Spanish as an official language?', '“Equatorial Guinea is the only African country that makes use of Spanish as the official language.”', 'Page 27'],
  ['What word order does Malagasy use, and what word order does Arabic use?', '“Arabic uses the VSO word order while Malagasy makes use of the VOS word order.”', 'Page 34'],
  ['How many person names does Wikidata contain in Yorùbá compared with English?', '“…4 million person names in English while only 32 thousand such names are available in Yorùbá…”', 'Page 96'],
  ['Who won the 2022 FIFA World Cup?', 'Not found in this document.', 'It says so instead of guessing.'],
]
segments('[data-paper]', (i) => {
  const [question, answer, page] = PAPERS[i]
  $('paper-question').textContent = question
  const strong = document.createElement('strong')
  strong.textContent = answer
  $('paper-answer').replaceChildren(strong, ` ${page}`)
  showTile(0, i)
})

// Averages over ten BrainWeb slices.
const BRAIN = [
  ['24.3 dB', 'similarity to the original (PSNR), averaged over ten slices. Higher is better.'],
  ['26.2 dB', 'after the Rao Transform, in about a millisecond a slice. Up from 24.3 when blurred.'],
  ['Original', 'The scan before I blurred it. The closer a method gets to this, the better.'],
]
segments('[data-brain]', (i) => {
  [$('brain-value').textContent, $('brain-note').textContent] = BRAIN[i]
  showTile(1, i)
})

// Slices scored in the study: slice number, then Dice.
const ORGANS = [
  { name: 'spleen', average: '0.91', total: 55, slices: [[23, 0.819], [26, 0.956], [29, 0.919], [32, 0.909], [35, 0.945]] },
  { name: 'hippocampus', average: '0.54', total: 35, slices: [[8, 0.538], [12, 0.606], [14, 0.669], [17, 0.622], [22, 0.571]] },
]
let organ = 0
function showSlice() {
  const at = Number($('slice').value)
  const { name, average, total, slices } = ORGANS[organ]
  const [number, dice] = slices[at]
  $('slice-value').textContent = `${number} of ${total}`
  $('slice').setAttribute('aria-valuetext', `Slice ${number} of ${total}`)
  $('slice').style.setProperty('--fill', `${at * 25}%`)
  $('dice').textContent = dice.toFixed(2)
  $('dice-note').textContent = `Dice score for this slice, where 1 is perfect. The ${name} averages ${average}.`
  showTile(2, organ * 5 + at)
  makeRoom()
}
segments('[data-organ]', (i) => { organ = i; showSlice() })
$('slice').addEventListener('input', showSlice)

// Mean error in dB at a signal-to-noise ratio of 10 dB, from the simulation: least squares, LMMSE, matching pursuit.
const PILOTS = {
  8: [-0.455, -0.592, -0.728],
  16: [-1.029, -1.295, -7.807],
  24: [-1.672, -2.17, -12.586],
  32: [-2.4, -3.185, -14.776],
  48: [-4.376, -6.435, -17.036],
  64: [-8.083, -11.872, -18.444],
}
const budgets = Object.keys(PILOTS).map(Number)
const bars = [...document.querySelectorAll('.bars dd')]
segments('[data-pilots]', (i) => {
  const count = budgets[i]
  const errors = PILOTS[count]
  errors.forEach((db, k) => {
    const left = 10 ** (db / 10)
    bars[k].firstElementChild.style.setProperty('--v', left.toFixed(3))
    bars[k].lastElementChild.textContent = `${Math.round(left * 100)}%`
  })
  const gain = errors[1] - errors[2]
  $('pilots-note').textContent = gain < 1
    ? `Error left in the estimate. With only ${count} signals, every method fails.`
    : `Error left in the estimate. At ${count} signals, matching pursuit beats LMMSE by ${gain.toFixed(1)} dB.`
  set(3, count)
}, budgets.indexOf(16))

const CAPTIONS = [
  ['en', 'A small bird standing on top of a bird feeder'],
  ['hi', 'एक छोटा पक्षी एक पक्षी फीडर के ऊपर खड़ा है'],
  ['kn', 'ಪಕ್ಷಿ ಫೀಡರ್ ಮೇಲೆ ನಿಂತಿರುವ ಸಣ್ಣ ಹಕ್ಕಿ'],
  ['te', 'పక్షి ఫీడర్ పైన ఒక చిన్న పక్షి నిలబడి ఉంది'],
]
segments('[data-language]', (i) => {
  const caption = $('caption');
  [caption.lang, caption.textContent] = CAPTIONS[i]
  set(4, i)
})

/* Light and dark */
function setTheme(dark, save) {
  root.dataset.theme = dark ? 'dark' : 'light'
  $('theme').setAttribute('aria-label', dark ? 'Switch to light' : 'Switch to dark')
  stage?.setNight(dark)
  wake()
  if (save) try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch { /* private browsing */ }
}
$('theme').addEventListener('click', () => setTheme(root.dataset.theme !== 'dark', true))

/* Scrolling. Positions are measured once and after a resize, never while scrolling. */
function measure() {
  screen = innerHeight
  const y = scrollY
  tops = stops.map((s) => s.getBoundingClientRect().top + y)
  heights = stops.map((s) => s.offsetHeight)
  const box = $('solid').getBoundingClientRect()
  cover = [box.top + y, box.bottom + y]
  makeRoom()
  stage?.setText(document.querySelector('.hero-text').getBoundingClientRect().bottom + y, document.querySelector('.contact-text').getBoundingClientRect().bottom + y - (document.documentElement.scrollHeight - screen), Math.min(screen, heights[0]))
  read()
}
function read() {
  const y = scrollY
  let i = 0
  while (i < tops.length - 1 && tops[i + 1] <= y) i++
  const next = tops[i + 1]
  // Travel over the last 90% of a screen before each stop, then rest.
  stop = next === undefined ? i : i + Math.min(1, Math.max(0, 1 - (next - y) / (screen * 0.9)))
  visible = y < cover[0] || y + screen > cover[1]
  stage?.setStop(stop)
  // On phones and tablets nothing is pinned: each sheet moves with its own text, so every swipe moves the page.
  stage?.setDrift(flowing.matches ? tops.slice(1, 6).map((top, k) => {
    const at = top - y
    // Side by side, a sheet waits beside text that is taller than the screen.
    return sideways.matches && at < 0 ? Math.min(0, at + heights[k + 1] - screen) : at
  }) : null)
  root.classList.toggle('away', stop > 0.25)
  const place = y + screen * 0.5
  const here = place >= cover[1] ? 2 : place >= cover[0] ? 1 : stop > 0.5 ? 0 : -1
  const rest = Math.round(stop)
  if (Math.abs(stop - rest) < (flowing.matches ? 0.3 : 0.02) && rest !== resting) {
    resting = rest
    if (rest > 0 && rest < 6) arrive(rest - 1)
  }
  navLinks.forEach((a, k) => a.setAttribute('aria-current', String(k === here)))
  wake()
}

/* Drawing. Stops by itself when nothing moves, when covered, and in hidden tabs. */
function wake() {
  if (!stage || running || !visible || document.hidden) return
  running = true
  last = 0
  requestAnimationFrame(tick)
}
function tick(now) {
  if (!stage || !visible || document.hidden) { running = false; return }
  const gap = last ? now - last : 16
  last = now
  slow = gap > 24 && gap < 200 ? slow + 1 : Math.max(0, slow - 1)
  if (slow > 20) { stage.lower(); slow = 0 }
  stage.frame(Math.min(0.05, gap / 1000), moving, reduced.matches)
  if (stop < 0.3) placeSheets()
  if (moving || !stage.settled) requestAnimationFrame(tick)
  else running = false
}
function placeSheets() {
  sheets.forEach((link, i) => {
    const { x, y, w, h } = stage.place(i)
    link.style.width = `${w}px`
    link.style.height = `${h}px`
    link.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px)`
  })
}

function setMotion(value) {
  moving = value
  $('motion').textContent = moving ? 'Pause motion' : 'Play motion'
  wake()
}

/* Case studies. Each opens beside its own sheet of glass, and has its own address. */
const study = $('study')
const cases = [...document.querySelectorAll('[data-case]')]
let current = -1
function showCase(i) {
  current = i
  cases.forEach((c, k) => { c.hidden = k !== i })
  study.setAttribute('aria-label', `Case study: ${cases[i].querySelector('h2').textContent}`)
  $('study-body').scrollTop = 0
  $('study-back').hidden = i === 0
  $('study-next').hidden = i === cases.length - 1
  const url = new URL(location.href)
  url.searchParams.set('project', cases[i].dataset.case)
  url.hash = ''
  history.replaceState(null, '', url)
  // Bring the matching glass into view behind the sheet.
  scrollTo({ top: tops[i + 1] + 8, behavior: 'instant' })
  read()
}
function openStudy(slug) {
  const i = cases.findIndex((c) => c.dataset.case === slug)
  if (i < 0) return
  showCase(i)
  if (!study.open) study.showModal()
  $('study-body').focus({ preventScroll: true })
}
document.querySelectorAll('[data-study]').forEach((b) => b.addEventListener('click', () => openStudy(b.dataset.study)))
$('close-study').addEventListener('click', () => study.close())
$('study-back').addEventListener('click', () => showCase(current - 1))
$('study-next').addEventListener('click', () => showCase(current + 1))
study.addEventListener('click', (e) => e.target === study && study.close())
study.addEventListener('close', () => {
  const url = new URL(location.href)
  url.searchParams.delete('project')
  history.replaceState(null, '', url)
  document.querySelector(`[data-study="${cases[current].dataset.case}"]`).focus({ preventScroll: true })
})

/* While a dialog is open, the page behind it stays put. */
const hold = (e) => { if (!e.target.closest?.('.study-body, #menu-list')) e.preventDefault() }
new MutationObserver(() => {
  const way = document.querySelector('dialog[open]') ? 'addEventListener' : 'removeEventListener'
  window[way]('wheel', hold, { passive: false })
  window[way]('touchmove', hold, { passive: false })
}).observe(document.body, { subtree: true, attributeFilter: ['open'] })

/* Menu, loaded the first time it is used */
const EMAIL = 'prajwalgowda7703@gmail.com'
const go = (id) => () => $(id).scrollIntoView()
const visit = (url) => () => open(url, '_blank', 'noopener')
const items = () => [
  ['Go to', [
    { name: 'Start', also: 'home top', run: go('top') },
    { name: 'Projects', also: 'work', run: go('papers') },
    { name: 'Background', also: 'experience education skills', run: go('background') },
    { name: 'Contact', also: 'email hire', run: go('contact') },
  ]],
  ['Case studies', cases.map((c) => ({ name: c.querySelector('h2').textContent, also: c.querySelector('.stack').textContent, run: () => openStudy(c.dataset.case) }))],
  ['Settings', [
    { name: root.dataset.theme === 'dark' ? 'Use light' : 'Use dark', also: 'theme night', stay: true, run: (again) => { setTheme(root.dataset.theme !== 'dark', true); again() } },
    { name: isOn() ? 'Turn sound off' : 'Turn sound on', also: 'audio mute', stay: true, run: (again) => { setSound(!isOn()); again() } },
    ...(stage ? [{ name: moving ? 'Pause motion' : 'Play motion', also: 'animation', stay: true, run: (again) => { setMotion(!moving); again() } }] : []),
  ]],
  ['Links', [
    { name: 'Copy email address', also: EMAIL, run: () => navigator.clipboard.writeText(EMAIL).catch(() => { location.href = `mailto:${EMAIL}` }) },
    { name: 'Download resume', also: 'cv pdf', run: () => document.querySelector('.hero a[download]').click() },
    { name: 'GitHub', run: visit('https://github.com/prajwalgowda7703') },
    { name: 'LinkedIn', run: visit('https://www.linkedin.com/in/prajwal-gowda7703') },
  ]],
]
let toggleMenu = null
async function menu() {
  toggleMenu ??= (await import('./menu.js')).createMenu(items)
  if (study.open) study.close()
  toggleMenu()
}
$('open-menu').addEventListener('click', menu)
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); menu() }
})

/* Real examples for the glass, fetched once the page is up. Until then, and if one fails, the etching stays. */
const EXAMPLES = [
  [0, new URL('./examples/papers.webp', import.meta.url), 4, 1],
  [1, new URL('./examples/brain.webp', import.meta.url), 3, 1],
  [2, new URL('./examples/organs.webp', import.meta.url), 5, 2],
  [4, new URL('./examples/bird.webp', import.meta.url), 1, 1],
]
async function loadExamples() {
  for (const [i, url, columns, rows] of EXAMPLES) {
    try {
      const bitmap = await createImageBitmap(await (await fetch(url)).blob())
      stage?.setPicture(i, bitmap, columns, rows)
      bitmap.close()
      wake()
    } catch { /* keep the etching */ }
  }
}

if (stage) {
  sheets.forEach((link, i) => {
    const on = () => { stage?.setHover(i); wake() }
    const off = () => { stage?.setHover(-1); wake() }
    link.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && on())
    link.addEventListener('pointerleave', off)
    link.addEventListener('focus', on)
    link.addEventListener('blur', off)
  })
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduced.matches) {
    addEventListener('pointermove', (e) => {
      stage?.setTilt((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
      wake()
    }, { passive: true })
  }
  $('motion').addEventListener('click', () => setMotion(!moving))
  if (!moving) $('motion').textContent = 'Play motion'
  // If the graphics driver resets, show the still picture, then pick up where we left off.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    stage = null
    root.classList.remove('live')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    try { stage = createStage(canvas) } catch { return }
    stage.setNight(root.dataset.theme === 'dark')
    chosen.forEach((value, i) => stage.setValue(i, value))
    tiles.forEach((n, i) => stage.setTile(i, n))
    loadExamples()
    measure()
    stage.frame(0.016, false, true)
    root.classList.add('live')
    wake()
  })
}

set(3, 16)
showSlice()
setTheme(root.dataset.theme === 'dark')
measure()
if (stage) {
  stage.frame(0.016, false, true)
  placeSheets()
  root.classList.add('live')
  ;(window.requestIdleCallback ?? setTimeout)(loadExamples)
}
/* The first slider and glass control a browser draws cost it about a tenth of a second.
   Draw a pair now, too faint to see, so that it happens while loading and not while scrolling. */
const warm = document.createElement('div')
warm.className = 'warm project teal'
warm.inert = true
for (const one of [document.querySelector('.project .slider'), document.querySelector('.project .segments')]) {
  const copy = one.cloneNode(true)
  copy.querySelectorAll('[id], [for]').forEach((e) => { e.removeAttribute('id'); e.removeAttribute('for') })
  warm.append(copy)
}
document.body.append(warm)
setTimeout(() => warm.remove(), 400)

addEventListener('scroll', read, { passive: true })
document.addEventListener('visibilitychange', wake)
new ResizeObserver(() => { stage?.resize(); measure() }).observe(root)
document.fonts.ready.then(measure)
wake()
const asked = new URLSearchParams(location.search).get('project')
if (asked) openStudy(asked)
