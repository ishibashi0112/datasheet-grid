const { setup } = require('./lib.cjs')
;(async () => {
  for (const scheme of ['dark', 'light']) {
    const t = await setup({ label: 'dark', scale: 2, colorScheme: scheme })
    const { page, wait, key, go, clickSel, newRowCellSel, shot, ev } = t
    await go('min?tr=rows', 'min')
    await page.locator('.ssg-body-row[data-row-key="b"] [data-ssg-col-key="qty"]').first().click()
    await page.keyboard.type('9'); await key('Enter')
    await clickSel(newRowCellSel('qty'))
    await page.keyboard.type('5'); await key('Enter')
    await clickSel(newRowCellSel('name'))
    await page.keyboard.press('F2'); await page.keyboard.type('draft'); await key('Tab')
    await shot(`min-${scheme}`, { clip: { x: 10, y: 60, width: 520, height: 300 } })
    t.info = { bg: await ev(() => getComputedStyle(document.querySelector('.ssg-root')).backgroundColor) }
    await t.finish({ info: t.info })
  }
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
