const { open, selectCell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/' })
  await selectCell(page, 'S0004', 'value'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  console.log(await page.evaluate(() => {
    const pop = document.querySelector('.ssg-select-editor-scroller').parentElement
    const hint = [...pop.querySelectorAll('*')].find(e => /Space/.test(e.textContent) && e.children.length === 0)
    const s = getComputedStyle(hint)
    return { hint: hint.outerHTML, overflow: s.textOverflow, sw: hint.scrollWidth, cw: hint.clientWidth, popW: pop.getBoundingClientRect().width, title: hint.getAttribute('title'), comboDesc: document.activeElement.getAttribute('aria-describedby') }
  }))
  await page.keyboard.press('Escape')
  await selectCell(page, 'S0012', 'value'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  console.log(await page.evaluate(() => { const pop = document.querySelector('.ssg-select-editor-scroller').parentElement; return [...pop.children].map(c => c.className + ' :: ' + c.textContent.slice(0, 60)) }))
  await browser.close()
})()
