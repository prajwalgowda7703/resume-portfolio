import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const IDS = ['top', 'papers', 'raodeblur', 'medsam', 'mmwave', 'captions', 'background', 'contact']

test.beforeEach(async ({ page }) => {
  page.problems = []
  page.on('pageerror', (e) => page.problems.push(e.message))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && page.problems.push(m.text()))
  page.on('requestfailed', (r) => r.failure()?.errorText !== 'net::ERR_ABORTED' && page.problems.push(`failed: ${r.url()}`))
})
test.afterEach(({ page }) => expect(page.problems).toEqual([]))

async function openPage(page, path = '/') {
  await page.goto(path)
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; return document.fonts.ready })
}
async function goTo(page, id) {
  await page.evaluate((to) => { const e = document.getElementById(to); scrollTo(0, e.getBoundingClientRect().top + scrollY + 4) }, id)
  await page.waitForTimeout(500)
}

const SIZES = { phone: [[320, 640], [360, 740], [375, 667], [390, 844], [430, 932]], desktop: [[768, 1024], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1920, 1080]] }
for (const [kind, sizes] of Object.entries(SIZES)) {
  for (const [width, height] of sizes) {
    test(`fits ${width} by ${height}`, async ({ page }, info) => {
      test.skip(info.project.name !== kind)
      await page.setViewportSize({ width, height })
      await openPage(page)
      await page.waitForTimeout(300)
      const gap = await page.evaluate(() => Math.min(...[...document.querySelectorAll('.sheets a')].map((a) => a.getBoundingClientRect().top)) - document.querySelector('.hero-text').getBoundingClientRect().bottom)
      expect(gap, 'glass touches the opening text').toBeGreaterThan(8)
      for (const id of IDS) {
        await goTo(page, id)
        const found = await page.evaluate(() => {
          const nav = document.querySelector('.nav').getBoundingClientRect().bottom
          const copies = [...document.querySelectorAll('.copy')].filter((c) => Math.abs(c.getBoundingClientRect().top) < 8)
          return {
            wide: document.documentElement.scrollWidth - innerWidth,
            glass: innerWidth < 768 && innerHeight > 660 ? copies.map((c) => c.firstElementChild.getBoundingClientRect().top - nav) : [],
            room: copies.flatMap((c) => [c.firstElementChild.getBoundingClientRect().top - nav, innerHeight - c.lastElementChild.getBoundingClientRect().bottom]),
          }
        })
        expect(found.wide, `${id} is too wide`).toBe(0)
        for (const space of found.glass) expect(space, `${id} leaves no space for its glass`).toBeGreaterThan(130)
        for (const room of found.room) expect(room, `${id} is cut off`).toBeGreaterThanOrEqual(0)
      }
    })
  }
}

test('spacing is on the grid and type is on the scale', async ({ page }) => {
  await openPage(page)
  await goTo(page, 'mmwave')
  const off = await page.evaluate(() => {
    const sizes = new Set()
    const wrong = []
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('svg, head, script')) continue
      const s = getComputedStyle(e)
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        const v = parseFloat(s[`padding${side}`])
        if (v % 4 > 0.01) wrong.push(`${e.tagName}.${e.className} padding ${v}`)
      }
      for (const g of [s.rowGap, s.columnGap]) if (parseFloat(g) % 4 > 0.01) wrong.push(`${e.tagName}.${e.className} gap ${g}`)
      if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
        sizes.add(parseFloat(s.fontSize))
        if (parseFloat(s.lineHeight) % 8 > 0.01) wrong.push(`${e.tagName}.${e.className} line height ${s.lineHeight}`)
      }
    }
    return { wrong: [...new Set(wrong)], sizes: [...sizes].sort((a, b) => a - b) }
  })
  expect(off.wrong).toEqual([])
  const scale = [14, 16, 20, 24, 32, 40, 48, 56, 64, 96, 112]
  expect(off.sizes.filter((s) => !scale.includes(s))).toEqual([])
})

for (const theme of ['light', 'dark']) {
  test(`accessible in ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await openPage(page)
    for (const id of ['top', 'papers', 'raodeblur', 'medsam', 'mmwave', 'background', 'contact']) {
      await goTo(page, id)
      const { violations } = await new AxeBuilder({ page }).include(`#${id}`).analyze()
      expect(violations.map((v) => `${id}: ${v.id} ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([])
    }
  })
}

test('every link inside the page works', async ({ page }) => {
  await openPage(page)
  const hrefs = await page.$$eval('a[href^="#"]', (links) => [...new Set(links.map((a) => a.getAttribute('href')))])
  for (const href of hrefs) expect(await page.locator(href).count(), href).toBe(1)
  await page.click('.nav nav a[href="#background"]')
  await expect.poll(() => page.evaluate(() => Math.abs(document.getElementById('background').getBoundingClientRect().top))).toBeLessThan(2)
  await expect(page.locator('.nav nav a[href="#background"]')).toHaveAttribute('aria-current', 'true')
  const resume = await page.request.get('/Prajwal-Gowda-Resume.pdf')
  expect(resume.headers()['content-type']).toContain('pdf')
})

test('the project controls change the page', async ({ page }) => {
  await openPage(page)
  await goTo(page, 'papers')
  await page.click('[data-paper="3"]')
  await expect(page.locator('#paper-answer')).toContainText('Not found in this document.')
  await goTo(page, 'raodeblur')
  await page.click('[data-brain="1"]')
  await expect(page.locator('#brain-value')).toHaveText('26.2 dB')
  await goTo(page, 'medsam')
  await page.click('[data-organ="1"]')
  await page.focus('#slice')
  await page.keyboard.press('End')
  await expect(page.locator('#dice')).toHaveText('0.57')
  await expect(page.locator('#slice-value')).toHaveText('22 of 35')
  await goTo(page, 'mmwave')
  await page.click('[data-pilots="64"]')
  await expect(page.locator('.bars')).toContainText('1%')
  await expect(page.locator('#pilots-note')).toContainText('6.6 dB')
  await goTo(page, 'captions')
  await page.click('[data-language="2"]')
  await expect(page.locator('#caption')).toHaveAttribute('lang', 'kn')
})

test('every project names its example, and its picture arrives', async ({ page }) => {
  const pictures = []
  page.on('response', (r) => /\/(papers|brain|organs|bird)[^/]*\.webp/.test(r.url()) && r.ok() && pictures.push(r.url()))
  await openPage(page)
  await expect.poll(() => pictures.length).toBe(4)
  for (const text of ['Natural Language Processing for African Languages', 'BrainWeb', 'Medical Segmentation Decathlon', '16 antennas', 'small bird']) {
    await expect(page.locator('.example', { hasText: text })).toHaveCount(1)
  }
})

test('case studies open, move, close and have their own address', async ({ page }) => {
  await openPage(page)
  await goTo(page, 'raodeblur')
  await page.click('[data-study="raodeblur"]')
  await expect(page.locator('#study h2:visible')).toHaveText('RaoDeblur')
  await expect(page).toHaveURL(/project=raodeblur/)
  await page.click('#study-next')
  await expect(page.locator('#study h2:visible')).toHaveText('MedSAM study')
  await page.keyboard.press('Escape')
  await expect(page.locator('#study')).toBeHidden()
  await expect(page).not.toHaveURL(/project=/)
  await expect(page.locator('[data-study="medsam"]')).toBeFocused()
  for (const slug of ['papers', 'raodeblur', 'medsam', 'mmwave', 'captions']) {
    await openPage(page, `/?project=${slug}`)
    await expect(page.locator(`[data-case="${slug}"]`)).toBeVisible()
    await expect(page.locator('#study-back')).toBeVisible({ visible: slug !== 'papers' })
    await expect(page.locator('#study-next')).toBeVisible({ visible: slug !== 'captions' })
    await page.waitForTimeout(450)
    expect(await page.$$eval('#study-body, #study .table', (all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).length), `${slug} is too wide`).toBe(0)
    const { violations } = await new AxeBuilder({ page }).include('#study').analyze()
    expect(violations.map((v) => `${slug}: ${v.id} ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([])
  }
})

test('the menu works from the keyboard', async ({ page }) => {
  await openPage(page)
  await page.keyboard.press('Control+k')
  await expect(page.locator('#menu-input')).toBeFocused()
  await page.keyboard.type('dark')
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.fill('#menu-input', 'mmwave')
  await page.keyboard.press('Enter')
  await expect(page.locator('#study h2:visible')).toHaveText('mmWave estimation')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('the menu stays in place when a setting changes', async ({ page }) => {
  await openPage(page)
  await page.keyboard.press('Control+k')
  const list = page.locator('#menu-list')
  for (const [before, after] of [['Use dark', 'Use light'], ['Use light', 'Use dark'], ['Turn sound on', 'Turn sound off'], ['Pause motion', 'Play motion']]) {
    await page.getByRole('option', { name: before }).scrollIntoViewIfNeeded()
    await page.getByRole('option', { name: before }).hover()
    const top = await list.evaluate((e) => e.scrollTop)
    expect(top).toBeGreaterThan(0)
    await page.getByRole('option', { name: before }).click()
    await expect(page.getByRole('option', { name: after })).toHaveAttribute('aria-selected', 'true')
    expect(await list.evaluate((e) => e.scrollTop)).toBe(top)
  }
  // The keyboard carries on from the same item.
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option', { name: 'Pause motion' })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option', { name: 'Copy email address' })).toHaveAttribute('aria-selected', 'true')
})

test('every swipe moves the page', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'touch only')
  await openPage(page)
  const touch = await page.context().newCDPSession(page)
  const copies = page.locator('.project:not(.warm) .copy')
  const look = () => copies.evaluateAll((all) => all.map((e) => e.getBoundingClientRect().top))
  const screen = page.viewportSize().height
  const swipe = async () => {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 640 }] })
    for (let i = 1; i <= 10; i++) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 640 - i * 32 }] })
    await page.waitForTimeout(120) // a gentle swipe, held at the end, so the page does not coast
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(100)
  }
  const end = await page.locator('#solid').evaluate((e) => e.getBoundingClientRect().top + scrollY)
  let before = await look()
  let swipes = 0
  while (await page.evaluate(() => scrollY) < end && swipes < 40) {
    await swipe()
    swipes++
    const after = await look()
    after.forEach((top, i) => {
      if (Math.abs(before[i]) < screen || Math.abs(top) < screen) expect(before[i] - top, `project ${i + 1} on swipe ${swipes}`).toBeGreaterThan(200)
    })
    before = after
  }
  // Six screens, a little over a third of a screen per swipe.
  expect(swipes).toBeLessThanOrEqual(20)
})

test('projects pause only briefly and keep their titles in view', async ({ page }, info) => {
  const sizes = info.project.name === 'phone' ? [[390, 844], [360, 640], [820, 1180], [1024, 1366]] : [[1920, 1080], [1440, 900], [1366, 650], [1280, 640], [1180, 820], [1024, 768]]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await openPage(page)
    const all = await page.locator('.project:not(.warm)').evaluateAll((list) => list.map((e) => {
      const copy = e.querySelector('.copy')
      const box = copy.getBoundingClientRect()
      return { rest: e.offsetHeight - copy.offsetHeight, title: copy.querySelector('h2').getBoundingClientRect().top - box.top, end: copy.lastElementChild.getBoundingClientRect().bottom - box.top }
    }))
    expect(all).toHaveLength(5)
    for (const one of all) {
      expect(one.rest, `${width}x${height} rest`).toBeLessThanOrEqual(height * 0.2 + 1)
      expect(one.title, `${width}x${height} title`).toBeGreaterThanOrEqual(68)
      expect(one.end, `${width}x${height} end`).toBeLessThanOrEqual(height + 1)
    }
  }
})

test('a phone on its side shows whole projects', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'phones only')
  for (const size of [{ width: 844, height: 390 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(size)
    await openPage(page)
    for (const id of ['papers', 'raodeblur', 'medsam', 'mmwave', 'captions']) {
      const room = await page.locator(`#${id}`).evaluate((e) => e.querySelector('h2').getBoundingClientRect().top - e.getBoundingClientRect().top)
      expect(room, `${id} title clears the navigation`).toBeGreaterThanOrEqual(72)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width)
  }
})

test('scrolling is smooth and nothing jumps', async ({ page }, info) => {
  await page.addInitScript(() => {
    window.shift = 0
    window.long = []
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.shift += e.value })).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.long.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true })
  })
  await openPage(page)
  await page.waitForTimeout(800)
  const r = await page.evaluate(async () => {
    window.long.length = 0
    const end = document.documentElement.scrollHeight - innerHeight
    const gaps = []
    const t0 = performance.now()
    let last = t0
    while (last - t0 < 7000) {
      scrollTo(0, (end * (last - t0)) / 7000)
      const now = await new Promise(requestAnimationFrame)
      gaps.push(now - last)
      last = now
    }
    gaps.shift()
    gaps.sort((a, b) => a - b)
    return { fps: Math.round(1000 / (gaps.reduce((a, b) => a + b) / gaps.length)), p95: Math.round(gaps[Math.floor(gaps.length * 0.95)]), worst: Math.round(gaps.at(-1)), missed: gaps.filter((g) => g > 25).length, frames: gaps.length, long: window.long, shift: Number(window.shift.toFixed(4)) }
  })
  console.log(info.project.name, JSON.stringify(r))
  expect(r.fps).toBeGreaterThanOrEqual(55)
  expect(r.long).toEqual([])
  expect(r.shift).toBeLessThan(0.01)
})

test('reduced motion holds still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openPage(page)
  await page.waitForTimeout(500)
  const a = await page.screenshot()
  await page.waitForTimeout(700)
  expect((await page.screenshot()).equals(a)).toBe(true)
})

test('without 3D, the still picture shows and everything else works', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : real.call(this, kind, ...rest) }
  })
  await openPage(page)
  await expect(page.locator('html')).not.toHaveClass(/live/)
  await expect(page.locator('.poster')).toBeVisible()
  await goTo(page, 'medsam')
  await page.click('[data-organ="1"]')
  await expect(page.locator('#dice')).toHaveText('0.67')
  await page.click('[data-study="medsam"]')
  await expect(page.locator('#study')).toBeVisible()
})

test('recovers when the graphics driver resets', async ({ page }) => {
  await openPage(page)
  const lose = await page.evaluateHandle(() => document.getElementById('stage').getContext('webgl2').getExtension('WEBGL_lose_context'))
  await lose.evaluate((e) => e.loseContext())
  await expect(page.locator('html')).not.toHaveClass(/live/)
  await expect(page.locator('.poster')).toBeVisible()
  await goTo(page, 'raodeblur')
  await page.click('[data-brain="2"]')
  await lose.evaluate((e) => e.restoreContext())
  await expect(page.locator('html')).toHaveClass(/live/)
  page.problems = page.problems.filter((p) => !p.includes('CONTEXT_LOST'))
})
