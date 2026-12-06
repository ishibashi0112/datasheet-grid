const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('?mode=tree&n=20000&cs=3&css=2')
  console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[aria-colspan], [data-ssg-col-span]')].slice(0, 3).map(e => e.getAttribute('data-ssg-col-key') + ' cs=' + e.getAttribute('data-ssg-col-span') + ' aria=' + e.getAttribute('aria-colspan') + ' w=' + e.getBoundingClientRect().width))))
  await shot(page, 'tree-colspan2')
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')))
  await browser.close()
})()
