const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await page.screenshot({ path: 'shots/01-initial.png' })
  const info = await page.evaluate(() => {
    const spanned = [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 12)
    const anyCell = document.querySelector('.ssg-body-cell')
    return {
      cellAttrs: anyCell ? [...anyCell.attributes].map((a) => `${a.name}=${a.value}`) : null,
      rowAttrs: anyCell ? [...anyCell.closest('.ssg-body-row').attributes].map((a) => `${a.name}=${a.value}`) : null,
      spanned: spanned.map((el) => ({ attrs: [...el.attributes].map((a) => `${a.name}=${a.value.slice(0, 80)}`), text: el.textContent, h: el.getBoundingClientRect().height, rowKey: el.closest('.ssg-body-row')?.getAttribute('data-row-key'), inner: el.innerHTML.slice(0, 200) })),
      count: document.querySelectorAll('.ssg-body-cell--spanned').length,
    }
  })
  console.log(JSON.stringify(info, null, 1))
  console.log(logs.join('\n'))
  await browser.close()
})()
