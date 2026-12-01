const { open, treeDom } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, loadMs } = await open('depth=all&persist=0')
  console.log('load', loadMs)
  await page.waitForTimeout(500)
  const html = await page.evaluate(() => {
    const r = document.querySelector('[role="row"][data-row-key]')
    return r ? r.outerHTML.slice(0, 3000) : 'none'
  })
  console.log(html)
  const rows = await page.evaluate(() => [...document.querySelectorAll('[data-row-key]')].slice(0, 6).map(e => e.tagName + ' ' + e.className + ' role=' + e.getAttribute('role') + ' ' + [...e.attributes].map(a => a.name + '=' + a.value).join(' ')))
  console.log(rows.join('\n'))
  const t = await treeDom(page)
  console.log(JSON.stringify(t.slice(0, 8), null, 1))
  await page.screenshot({ path: '../shots/probe.png' })
  console.log(logs.join('\n'))
  await browser.close()
})()
