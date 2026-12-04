const { open } = require('./lib.cjs')
;(async () => {
  for (const theme of ['light', 'dark']) {
    const { browser, page } = await open({ query: '?theme=' + theme })
    const r = await page.evaluate(() => { const l = document.querySelector('.app > .ssg-root .ssg-range-decoration-label'); const cs = getComputedStyle(l); const root = getComputedStyle(document.querySelector('.app > .ssg-root')); return { parent: l.parentElement.className, color: cs.color, bg: cs.backgroundColor, tokenDeco: root.getPropertyValue('--ssg-range-decoration'), tokenContrast: root.getPropertyValue('--ssg-range-decoration-contrast') } })
    console.log(theme, JSON.stringify(r))
    await browser.close()
  }
})()
