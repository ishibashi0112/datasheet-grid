const { open, clickCell, cellText, sleep, listboxState, stats, resetStats } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await page.evaluate(() => { window.__s2.config.optionDelayFor = (q) => (q.length > 1 ? 600 : 100) })
  for (const variant of ['enter-during-loading', 'enter-after-arrival']) {
    await resetStats(page)
    const row = variant === 'enter-during-loading' ? 6 : 8
    await clickCell(page, row, 'supplierId')
    await page.keyboard.type('S-00', { delay: 0 })
    await sleep(900)
    await page.keyboard.type('3', { delay: 0 })
    await sleep(250)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await sleep(50)
    await page.screenshot({ path: `shots/27-${variant}-mid.png`, clip: { x: 150, y: 100, width: 520, height: 520 } })
    if (variant === 'enter-after-arrival') {
      await sleep(800)
      const st = await listboxState(page)
      console.log(variant, 'after arrival', JSON.stringify(st.options.slice(0, 3).map((o) => o.text + ':' + o.sel)))
      await page.screenshot({ path: `shots/27-${variant}-arrived.png`, clip: { x: 150, y: 100, width: 520, height: 520 } })
    }
    await page.keyboard.press('Enter')
    await sleep(1200)
    const s = await stats(page)
    console.log(variant, 'committed', (await cellText(page, row, 'supplierId')).replace('\n', ''), JSON.stringify(s.updateRows.map((u) => u.updates[0].fields.supplierId)))
  }
  await browser.close()
})()
