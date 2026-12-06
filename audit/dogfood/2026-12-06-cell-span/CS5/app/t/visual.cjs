const { open } = require('./lib.cjs')
const fs = require('fs')
async function states(base, tag) {
  process.env.BASE = base
  const { browser, page, logs } = await open('fail=0' + (process.env.DARK ? '&dark=1' : ''), {})
  const shot = async (name) => { const el = await page.$('.ssg-root'); await page.mouse.move(1270, 795); await page.waitForTimeout(350); await el.screenshot({ path: `shots/cmp/${name}-${tag}.png` }) }
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  await shot('a-initial')
  await page.mouse.click(colX.store, await rowY('S4')); await page.keyboard.down('Shift'); await page.mouse.click(colX.date, await rowY('S7')); await page.keyboard.up('Shift')
  await shot('b-select-store-date')
  await page.mouse.click(colX.slot, await rowY('S4'))
  await shot('c-select-slot')
  await page.mouse.move(colX.staff, await rowY('S4')); await page.waitForTimeout(300)
  const el = await page.$('.ssg-root'); await el.screenshot({ path: `shots/cmp/d-hover-${tag}.png` })
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 17950 }); await page.waitForTimeout(400)
  await shot('e-scroll-17950')
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('S39'), { align: 'center' }) }); await page.waitForTimeout(400)
  await page.mouse.click(colX.note, await rowY('S39'))
  await shot('f-closed-note-active')
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 0 }); await page.waitForTimeout(300)
  await page.mouse.click(colX.date, await rowY('S2')); await page.keyboard.type('2026/12/3')
  await shot('g-editor-open')
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.__app.grid().applyState({ sort: [{ columnKey: 'date', direction: 'asc' }] })); await page.waitForTimeout(500)
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 0 }); await page.waitForTimeout(300)
  await shot('h-sorted-date')
  await browser.close()
  return logs
}
;(async () => {
  const tagS = process.env.DARK ? 'solid-dark' : 'solid', tagR = process.env.DARK ? 'react-dark' : 'react'
  await states('http://127.0.0.1:5765', tagS)
  await states('http://127.0.0.1:5767', tagR)
  // 画素の差
  const { chromium } = require('playwright')
  const b = await chromium.launch(); const p = await b.newPage()
  for (const f of fs.readdirSync('shots/cmp').filter((f) => f.endsWith(`-${tagS}.png`))) {
    const name = f.replace(`-${tagS}.png`, '')
    const a = fs.readFileSync(`shots/cmp/${name}-${tagS}.png`).toString('base64'), r = fs.readFileSync(`shots/cmp/${name}-${tagR}.png`).toString('base64')
    const res = await p.evaluate(async ([a, r]) => {
      const load = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/png;base64,' + s })
      const [ia, ir] = await Promise.all([load(a), load(r)])
      if (ia.width !== ir.width || ia.height !== ir.height) return { size: `${ia.width}x${ia.height} vs ${ir.width}x${ir.height}` }
      const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height; const x = c.getContext('2d')
      x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data
      x.drawImage(ir, 0, 0); const dr = x.getImageData(0, 0, c.width, c.height).data
      let n = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1
      for (let i = 0; i < da.length; i += 4) { if (Math.abs(da[i] - dr[i]) + Math.abs(da[i + 1] - dr[i + 1]) + Math.abs(da[i + 2] - dr[i + 2]) > 30) { n++; const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width); minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py) } }
      return { diffPixels: n, box: n ? [minX, minY, maxX, maxY] : null }
    }, [a, r])
    console.log(name, JSON.stringify(res))
  }
  await b.close()
})()
