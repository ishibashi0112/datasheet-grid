const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  console.log(await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-pane]')].map(e => e.getAttribute('data-pane') + ':' + e.className.split(' ')[0] + ':' + Math.round(e.getBoundingClientRect().left) + '-' + Math.round(e.getBoundingClientRect().right)))].slice(0, 20)))
  await browser.close()
})()
