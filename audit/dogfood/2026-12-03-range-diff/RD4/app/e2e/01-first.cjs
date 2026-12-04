const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await shot(page, '01-first')
  const info = await page.evaluate(() => {
    const root = document.querySelector('.ssg-root')
    return {
      rootClass: root.className,
      bar: [...root.querySelectorAll('.ssg-bar-chip, .ssg-bar-diff-nav-btn')].map((e) => `${e.className} | ${e.textContent} | ${e.getAttribute('aria-label')} | disabled=${e.disabled} aria-disabled=${e.getAttribute('aria-disabled')} tabindex=${e.getAttribute('tabindex')}`),
      decos: [...document.querySelectorAll('.ssg-range-decoration')].map((e) => `${e.getAttribute('data-ssg-range-decoration')} ${e.className}`),
      labels: [...document.querySelectorAll('.ssg-range-decoration-label')].map((e) => e.textContent),
      removed: document.querySelectorAll('.ssg-body-row--removed').length,
      added: document.querySelectorAll('.ssg-body-row--added').length,
    }
  })
  console.log(JSON.stringify(info, null, 2))
  console.log(logs.join('\n'))
  await browser.close()
})()
