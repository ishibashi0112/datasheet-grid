const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('/')
  const html = await page.evaluate(() => {
    const out = []
    for (const key of ['1', '11', '111', '13']) {
      const rows = document.querySelectorAll(`.ssg-body-row[data-row-key="${key}"]`)
      rows.forEach((r) => out.push(r.getAttribute('data-pane') + ': ' + r.outerHTML.slice(0, 2500)))
    }
    return out.join('\n\n')
  })
  console.log(html)
  await browser.close()
})()
