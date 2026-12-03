const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const cell = page.locator('[data-row-key="1"] [data-ssg-col-key="labels"]').first()
  await cell.click()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  await shot(page, 'ms-open')
  const info = await page.evaluate(() => {
    const ed = document.querySelector('.ssg-cell-editor')
    const pops = [...document.querySelectorAll('body > *')].filter(e => e.id !== 'root').map(e => e.outerHTML.slice(0, 3000))
    return { editor: ed && ed.outerHTML.slice(0, 2000), pops, active: document.activeElement && document.activeElement.outerHTML.slice(0, 300) }
  })
  console.log(JSON.stringify(info, null, 1))
  console.log(logs.join('\n'))
  await browser.close()
})()
