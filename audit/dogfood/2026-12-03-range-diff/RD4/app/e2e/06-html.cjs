const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  const info = await page.evaluate(() => {
    const root = document.querySelector('.app > .ssg-root')
    const rh = root.querySelector('.ssg-row-header-cell--removed')
    const removedRowCenter = root.querySelector('.ssg-body-row--removed:not([data-pane="left"])')
    const chg = root.querySelector('.ssg-body-cell--unsaved')
    const added = root.querySelector('.ssg-row-header-cell--added')
    const bar = root.querySelector('.ssg-bar-chip--diff')
    const nav = root.querySelector('.ssg-bar-diff-nav-btn')
    const deco = root.querySelector('.ssg-range-decoration')
    return {
      rh: rh.outerHTML,
      removedCenter: removedRowCenter.outerHTML.slice(0, 900),
      chg: chg.outerHTML.slice(0, 600),
      added: added?.outerHTML,
      bar: bar.outerHTML,
      nav: nav.parentElement.outerHTML,
      deco: deco.outerHTML,
    }
  })
  for (const [k, v] of Object.entries(info)) console.log(`--- ${k}\n${v}`)
  await browser.close()
})()
