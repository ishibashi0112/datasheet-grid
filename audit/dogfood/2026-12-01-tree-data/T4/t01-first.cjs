const { open, readTree, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  await shot(page, '01-first')
  const info = await page.evaluate(() => {
    const grid = document.querySelector('[role="treegrid"], [role="grid"]')
    return {
      role: grid?.getAttribute('role'),
      label: grid?.getAttribute('aria-label'),
      rowcount: grid?.getAttribute('aria-rowcount'),
      colcount: grid?.getAttribute('aria-colcount'),
      activedesc: grid?.getAttribute('aria-activedescendant'),
      tabindex: grid?.getAttribute('tabindex'),
      rowHtml: document.querySelector('.ssg-body-row[data-row-key="1"]')?.outerHTML.slice(0, 1500),
    }
  })
  console.log(JSON.stringify(info, null, 1))
  const tree = await readTree(page)
  console.log(tree.slice(0, 12))
  console.log(logs.join('\n'))
  await browser.close()
})()
