const { openCmp } = require('./cmplib.cjs')
const { visPart, openColumnMenu, clickMenuItem } = require('./lib.cjs')
;(async () => {
  for (const which of ['v151', 'vcand']) {
    const { browser, page, logs } = await openCmp(which)
    const g = (fn, a) => page.evaluate(fn, a)
    const keyAtActive = () => g(() => { const gr = window.__grid; const a = gr.getActiveCell(); for (const k of Object.keys(window.__rows[0])) if (gr.getColIndex(k) === a?.col) return `${a.row}:${k}`; return JSON.stringify(a) })
    // 1: leaf header label click while scrolled down
    await g(() => window.__grid.setScrollPosition({ top: 36 * 1500, left: 0 })); await page.waitForTimeout(300)
    let h = await visPart(page, '.ssg-header-cell[data-ssg-col-key="tokyo_m07"] .ssg-header-label')
    await page.mouse.click(h.cx, h.cy); await page.waitForTimeout(300)
    console.log(which, 'leaf header click while scrolled: scrollTop', (await g(() => window.__grid.getScrollPosition())).top, 'sel', JSON.stringify(await g(() => window.__grid.getSelection())))
    // 2: narrow right aligned header center click
    await g(() => window.__grid.clearSelection())
    h = await visPart(page, '.ssg-header-cell[data-ssg-col-key="tokyo_m09"]')
    await page.mouse.click(h.cx, h.cy); await page.waitForTimeout(300)
    console.log(which, 'narrow header center click sel', JSON.stringify(await g(() => window.__grid.getSelection())))
    // 3: undo after hiding a column via tool panel
    const c = await visPart(page, `[role="row"][aria-rowindex="4"] [data-ssg-col-key="tokyo_m10"]`)
    await page.mouse.click(c.cx, c.cy); await page.keyboard.type('4321'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
    await openColumnMenu(page, 'tokyo_m11'); await clickMenuItem(page, '列の表示'); await page.waitForTimeout(500)
    const t = page.locator('.ssg-chooser-row', { hasText: '4月' }).first()
    const b = await t.locator('.ssg-chooser-toggle').boundingBox(); await page.mouse.click(b.x + 10, b.y + b.height / 2); await page.waitForTimeout(300)
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); await g(() => window.__grid.focus())
    console.log(which, 'after hide tokyo_m04 via panel active', await keyAtActive())
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300)
    console.log(which, 'after undo value', await g(() => window.__rows[2].tokyo_m10), 'active', await keyAtActive())
    console.log(logs.filter(l => !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
