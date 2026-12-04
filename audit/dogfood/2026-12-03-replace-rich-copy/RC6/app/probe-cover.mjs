import { open, helpers } from './lib.mjs'
const base = process.env.BASE ?? 'http://localhost:5666/'
for (const vw of [1800, 1100]) {
  const { browser, page } = await open(base + '#purchase', { viewport: { width: vw, height: 700 } })
  const h = helpers(page)
  await page.waitForSelector('[data-row-key="L0001"]'); await h.wait(300)
  const note1 = await h.text('L0001', 'note')
  await h.clickCell('L0001', 'item')
  await page.keyboard.press('Control+h'); await h.wait(200)
  await page.keyboard.type(note1.slice(0, 4)); await h.wait(600)
  const r = await page.evaluate(() => {
    const bar = document.querySelector('.ssg-find-bar').getBoundingClientRect()
    const m = document.querySelector('.ssg-find-mark--current')
    const cell = m?.closest('[data-ssg-col-key]')
    const c = m?.getBoundingClientRect()
    const hit = c && !(c.right < bar.left || c.left > bar.right || c.bottom < bar.top || c.top > bar.bottom)
    return { bar: [bar.left, bar.top, bar.right, bar.bottom].map(Math.round), mark: c && [c.left, c.top, c.right, c.bottom].map(Math.round), row: m?.closest('[data-row-key]')?.getAttribute('data-row-key'), col: cell?.getAttribute('data-ssg-col-key'), covered: hit }
  })
  await page.screenshot({ path: `../out/p2b/cover-${vw}.png` })
  console.log(vw, note1, JSON.stringify(r))
  await browser.close()
}
