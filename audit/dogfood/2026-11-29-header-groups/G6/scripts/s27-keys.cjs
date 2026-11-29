const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1500 })
  const activeKey = () => page.evaluate(() => { const a = window.__g6.grid().getActiveCell(); if (!a) return 'none'; const cell = document.querySelector(`.ssg-body-row[data-row-index="${a.row}"] .ssg-body-cell--active`) || document.querySelector('.ssg-body-cell--active'); return `r${a.row}c${a.col}:${cell?.getAttribute('data-ssg-col-key')}` })
  await page.evaluate(() => { window.__g6.grid().setColumnGroupOpen('w2', false); window.__g6.grid().setColumnGroupOpen('w3', false) }); await page.waitForTimeout(300)
  await L.clickCell(page, 2, 'd1')
  const seq = []
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'Control+ArrowRight', 'Control+ArrowLeft', 'End', 'Home', 'Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Control+End', 'Control+Home']) {
    await page.keyboard.press(k); await page.waitForTimeout(120); seq.push(k + '→' + (await activeKey()))
  }
  console.log(seq.join('\n'))
  await shot('27-keys', { clip: { x: 0, y: 40, width: 1400, height: 250 } })
  // Shift+→ で範囲を広げて閉じた列をまたぐ → コピー
  await L.clickCell(page, 3, 'd2')
  await page.keyboard.press('Shift+ArrowRight'); await page.keyboard.press('Shift+ArrowRight')
  console.log('shift-range', JSON.stringify((await L.state(page)).sel))
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
