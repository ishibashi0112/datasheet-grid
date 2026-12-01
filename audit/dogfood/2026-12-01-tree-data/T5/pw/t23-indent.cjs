const { open, frames, checkTree } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('depth=all&persist=0')
  await page.addStyleTag({ content: '.ssg-root { --ssg-tree-indent: 24px; }' })
  await frames(page, 3)
  await checkTree(page, 'indent 24px', { indent: 24 })
  for (const top of [30000, 300000]) { await page.evaluate((t) => window.grid.setScrollPosition({ top: t }), t = top); await frames(page, 3); await checkTree(page, 'indent 24 scroll ' + top, { indent: 24 }) }
  await page.screenshot({ path: '../shots/t23-indent24.png', clip: { x: 0, y: 170, width: 800, height: 260 } })
  await browser.close()
})()
