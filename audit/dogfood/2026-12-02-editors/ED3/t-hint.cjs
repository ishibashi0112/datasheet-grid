const { open, cell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  for (const col of ['labels', 'assignees', 'reviewers']) {
    await cell(page, 1, col).click(); await page.keyboard.press('Enter'); await page.waitForTimeout(600)
    console.log(col, await page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); const h = [...p.querySelectorAll('*')].find(e => e.children.length === 0 && e.textContent.startsWith('Space')); return JSON.stringify({ pop: Math.round(p.getBoundingClientRect().width), cls: h.className, sw: h.scrollWidth, cw: h.clientWidth, title: h.getAttribute('title') }) }))
    await page.keyboard.press('Escape'); await page.waitForTimeout(200)
  }
  await browser.close()
})()
