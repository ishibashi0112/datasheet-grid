const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('fail=0&confirmSpan=1')
  console.log(await page.evaluate(() => { const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); return JSON.stringify(sc) + '\n' + [...document.querySelectorAll('.ssg-body-cell[data-ssg-col-key="confirmed"][data-ssg-row-span]')].slice(0, 12).map((c) => `${c.closest('.ssg-body-row').getAttribute('data-row-key')}:${c.getAttribute('data-ssg-row-span')}:${JSON.stringify(c.getBoundingClientRect())}`).join('\n') }))
  await browser.close()
})()
