const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  // Tab でグリッドまで
  const path = []
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    const f = await page.evaluate(() => {
      const a = document.activeElement
      return `${a.tagName}.${a.className} role=${a.getAttribute('role')} label=${a.getAttribute('aria-label') ?? a.textContent?.slice(0, 20)}`
    })
    path.push(f)
    if (f.includes('treegrid') || f.includes('gridcell')) break
  }
  console.log(path.join('\n'))
  const st = await page.evaluate(() => {
    const a = document.activeElement
    const grid = document.querySelector('[role="treegrid"]')
    const sel = [...document.querySelectorAll('[aria-selected="true"]')].map((e) => e.outerHTML.slice(0, 300))
    return { ad: grid.getAttribute('aria-activedescendant'), active: a.outerHTML.slice(0, 300), sel, activeCls: [...document.querySelectorAll('[class*="active"]')].map((e) => e.className).slice(0, 10) }
  })
  console.log(JSON.stringify(st, null, 1))
  await browser.close()
})()
