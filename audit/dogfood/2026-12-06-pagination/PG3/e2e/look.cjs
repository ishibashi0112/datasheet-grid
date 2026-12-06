const { chromium } = require('playwright')
const BASE = 'http://localhost:5683'
;(async () => {
  const browser = await chromium.launch()
  for (const [name, path] of [['tw', '/'], ['plain', '/plain.html']]) {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage()
    await page.goto(BASE + path + '?fail=0&delay=200')
    await page.waitForFunction(() => window.__app.rows().length > 0 && !document.querySelector('.ssg-root--loading'))
    await page.click('label:has-text("高さに合わせる")')
    await page.waitForTimeout(600)
    await page.evaluate(() => window.__grid.setPage(2))
    await page.waitForTimeout(300)
    const nav = await page.$('.ssg-pager')
    await nav.scrollIntoViewIfNeeded()
    const bar = await nav.evaluateHandle((n) => n.parentElement)
    await bar.screenshot({ path: `${__dirname}/../shots/look-pager-${name}.png` })
    console.log(name, 'grid height', await page.evaluate(() => document.querySelector('.ssg-root').getBoundingClientRect().height))
    const st = await page.evaluate(() => {
      const s = document.querySelector('.ssg-pager-size-select')
      const cs = getComputedStyle(s)
      const b = document.querySelector('.ssg-pager-button--page[aria-current="page"]')
      const bs = getComputedStyle(b)
      return { select: { border: cs.border, bg: cs.backgroundColor, appearance: cs.appearance, padding: cs.padding, font: cs.fontSize, radius: cs.borderRadius, h: s.getBoundingClientRect().height }, cur: { border: bs.border, bg: bs.backgroundColor, color: bs.color, radius: bs.borderRadius, padding: bs.padding, cursor: bs.cursor } }
    })
    console.log(name, JSON.stringify(st))
    // ダーク
    if (name === 'tw') {
      await page.click('label:has-text("ダーク")')
      await page.waitForTimeout(400)
      await page.screenshot({ path: `${__dirname}/../shots/look-dark.png`, clip: { x: 0, y: 500, width: 1440, height: 400 } })
      await page.click('.ssg-pager-size-select')
      await page.waitForTimeout(300)
    }
    await page.context().close()
  }
  await browser.close()
})()
