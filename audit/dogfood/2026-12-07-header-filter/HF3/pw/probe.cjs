const { open } = require('./common.cjs')
;(async () => {
  const { browser, page } = await open()
  await page.locator('.ssg-body-cell').nth(3).click()
  await page.waitForTimeout(200)
  console.log(await page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('[class*=active], [data-ssg-active], [aria-selected=true]')) out.push(el.tagName + ' ' + el.className + ' ' + [...el.attributes].map((a) => a.name).join(','))
    return out.slice(0, 10)
  }))
  console.log(await page.evaluate(() => document.querySelector('.ssg-body-row')?.outerHTML.slice(0, 800)))
  await browser.close()
})()
