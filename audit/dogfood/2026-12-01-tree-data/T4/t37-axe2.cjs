const { open } = require('./lib.cjs')
const fs = require('fs')
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
async function runAxe(page, label, context) {
  await page.evaluate(axeSrc)
  const res = await page.evaluate(async (context) => {
    const r = await window.axe.run(context, { resultTypes: ['violations'] })
    return r.violations.map((v) => `${v.id}(${v.impact}) x${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' / ')}`)
  }, context)
  console.log(`axe ${label}: violations ${res.length}`, res.join('\n  '))
}
;(async () => {
  {
    const { browser, page } = await open('/')
    await page.click('text=ダイアログで開く'); await page.waitForTimeout(500)
    await runAxe(page, 'ダイアログ', 'dialog')
    await browser.close()
  }
  {
    const { browser, page } = await open('/?combo=detailRow')
    await page.locator('.ssg-detail-toggle').first().click(); await page.waitForTimeout(300)
    await runAxe(page, 'detailRow + treeData', '.ssg-root')
    await browser.close()
  }
  {
    const { browser, page } = await open('/', { context: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } })
    await runAxe(page, 'タッチ 390px', '.ssg-root')
    await browser.close()
  }
})()
