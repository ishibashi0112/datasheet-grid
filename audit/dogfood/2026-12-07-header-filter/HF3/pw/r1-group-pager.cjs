const { open, filterInput, state, counts, active, activeCell } = require('./common.cjs')
;(async () => {
  {
    const { browser, page, logs } = await open('?group')
    await page.waitForTimeout(500)
    const grpRow = page.locator('.ssg-body-row').first()
    console.log('group row cells:', await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row')].slice(0, 3).map((r) => r.getAttribute('data-pane') + ':' + r.className + ' ri=' + r.getAttribute('aria-rowindex'))))
    // 金額の列のグループ行のセル
    const cell = page.locator('.ssg-body-row').filter({ has: page.locator('[data-ssg-col-key=amount]') }).first().locator('[data-ssg-col-key=amount]')
    await cell.click()
    console.log('clicked group-row amount; activedesc', await page.evaluate(() => { const ad = document.querySelector('[aria-activedescendant]')?.getAttribute('aria-activedescendant'); const e = ad && document.getElementById(ad); return e ? e.outerHTML.slice(0, 200) : ad }))
    await page.keyboard.press('ArrowUp')
    const a = await active(page)
    console.log('↑ from group row amount:', a.hf ? '欄[' + a.hf + ']' : a.tag + '.' + a.cls)
    if (a.hf) {
      await page.keyboard.press('ArrowDown')
      console.log('↓ back:', await page.evaluate(() => { const ad = document.querySelector('[aria-activedescendant]')?.getAttribute('aria-activedescendant'); const e = ad && document.getElementById(ad); return e ? e.textContent : ad }))
    }
    // 部門(グループ元・非表示)の条件を状態から
    console.log('dept col visible?', await page.evaluate(() => !!document.querySelector('[data-ssg-header-filter-key=dept]')))
    console.log('  console:', logs.join(' | ') || '(なし)')
    await browser.close()
  }
  {
    const { browser, page, logs } = await open('?pagination')
    const pagers = await page.evaluate(() => [...document.querySelectorAll('.ssg-pager, [class*=pager]')].map((e) => e.className + ' :: ' + e.textContent))
    console.log('pagers', pagers)
    await (await filterInput(page, 'amount')).click()
    await page.keyboard.type('>1500000')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(600)
    console.log('after filter', await page.evaluate(() => [...document.querySelectorAll('.ssg-pager *')].filter((e) => e.children.length === 0 && e.textContent.trim()).map((e) => `${e.className}${e.getAttribute('aria-live') ? '[live]' : ''}${e.closest('[aria-live]') ? '{in-live}' : ''}:${e.textContent}`)))
    await page.screenshot({ path: '../shots/r1-pager.png', clip: { x: 0, y: 560, width: 1400, height: 140 } })
    console.log('  console:', logs.join(' | ') || '(なし)')
    await browser.close()
  }
})()
