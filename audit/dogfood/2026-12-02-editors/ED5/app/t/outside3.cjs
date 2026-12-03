const { open, clickCell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('', {})
  await clickCell(page, 'b5', 'title')
  for (const [px, py] of [[1392, 400], [8, 400], [1392, 100]]) {
    await page.mouse.click(px, py); await page.waitForTimeout(100)
    const sel = await page.evaluate(() => { const s = document.getSelection(); const n = s.anchorNode; const el = n && (n.nodeType === 1 ? n : n.parentElement); return { type: s.type, node: el && (el.className + ' ' + (el.getAttribute('aria-label') || '')).slice(0, 80), text: n && n.textContent.slice(0, 20) } })
    console.log(px, py, JSON.stringify(sel))
    await clickCell(page, 'b5', 'title')
    const sel2 = await page.evaluate(() => { const s = document.getSelection(); const n = s.anchorNode; const el = n && (n.nodeType === 1 ? n : n.parentElement); return el && el.className.slice(0, 60) })
    console.log('  after clicking a cell, selection still at:', sel2)
  }
  await browser.close()
})()
