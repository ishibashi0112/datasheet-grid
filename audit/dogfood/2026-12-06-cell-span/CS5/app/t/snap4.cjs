const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('fail=0')
  const top = () => page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('S503'), { align: 'start' }) }); await page.waitForTimeout(300)
  await page.mouse.click(colX.date, await rowY('S503')); await page.waitForTimeout(200)
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(200)
  await page.evaluate(() => {
    window.__log = []
    const sc = document.querySelector('.ssg-scroll-container')
    sc.addEventListener('scroll', () => window.__log.push('scroll ' + Math.round(sc.scrollTop)))
    const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')
    Object.defineProperty(sc, 'scrollTop', { get() { return desc.get.call(this) }, set(v) { window.__log.push('set scrollTop ' + v + ' @ ' + (new Error().stack.split('\n')[2] || '').trim().slice(0, 140)); desc.set.call(this, v) }, configurable: true })
    const st = sc.scrollTo.bind(sc); sc.scrollTo = (...a) => { window.__log.push('scrollTo ' + JSON.stringify(a) + ' @ ' + (new Error().stack.split('\n')[2] || '').trim().slice(0, 140)); return st(...a) }
    const origSIV = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function (...a) { window.__log.push('scrollIntoView ' + this.className); return origSIV.apply(this, a) }
  })
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 150 })
  await page.waitForTimeout(600)
  console.log('top', await top())
  console.log((await page.evaluate(() => window.__log)).join('\n'))
  await browser.close()
})()
