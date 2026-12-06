const { open } = require('./lib.cjs')
;(async () => {
  const q = process.argv[2] || 'fail=0'
  const { browser, page, logs } = await open(q)
  const top = () => page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  const ae = () => page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName}.${e.className} role=${e.getAttribute('role')} tabindex=${e.getAttribute('tabindex')} aad=${e.getAttribute('aria-activedescendant')}` : null })
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('S503'), { align: 'start' }) }); await page.waitForTimeout(300)
  await page.mouse.click(colX.date, await rowY('S503')); await page.waitForTimeout(200)
  console.log('after click', await ae())
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(200)
  console.log('after ArrowLeft', await ae())
  // スクロールイベントの記録
  await page.evaluate(() => { window.__scrollLog = []; const sc = document.querySelector('.ssg-scroll-container'); sc.addEventListener('scroll', () => window.__scrollLog.push(Math.round(sc.scrollTop))); const orig = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function (...a) { window.__scrollLog.push('scrollIntoView ' + this.className); return orig.apply(this, a) }; const of = HTMLElement.prototype.focus; HTMLElement.prototype.focus = function (...a) { window.__scrollLog.push('focus ' + this.className + ' ' + JSON.stringify(a)); return of.apply(this, a) } })
  // スクロールバーを掴んで上へ(実際の操作)
  const sc = await page.$('.ssg-scroll-container'); const b = await sc.boundingBox()
  const metrics = await page.evaluate(() => { const s = document.querySelector('.ssg-scroll-container'); return { sh: s.scrollHeight, ch: s.clientHeight, cw: s.clientWidth, ow: s.offsetWidth, top: s.scrollTop } })
  console.log(metrics, b)
  const track = metrics.ch
  const thumbH = Math.max(18, track * track / metrics.sh)
  const thumbY = b.y + (metrics.top / (metrics.sh - metrics.ch)) * (track - thumbH) + thumbH / 2
  const x = b.x + metrics.cw + (metrics.ow - metrics.cw) / 2
  console.log('thumb at', x, thumbY, 'el', await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [x, thumbY]))
  await page.mouse.move(x, thumbY); await page.mouse.down()
  for (let i = 1; i <= 10; i++) { await page.mouse.move(x, thumbY - (thumbY - b.y - 20) * i / 10); await page.waitForTimeout(30) }
  await page.mouse.up(); await page.waitForTimeout(600)
  console.log('after scrollbar drag up: top', await top())
  console.log((await page.evaluate(() => window.__scrollLog)).slice(0, 40).join(' | '))
  await page.screenshot({ path: 'shots/10-after-drag.png' })
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
