const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await L.open('http://localhost:5606/', { wait: 1500 })
  await page.evaluate(() => { for (const k of ['w2', 'w3']) window.__g6.grid().setColumnGroupOpen(k, false) }); await page.waitForTimeout(400)
  console.log(JSON.stringify(await page.evaluate(() => {
    const c = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="w2"]')
    const b = c.querySelector('.ssg-col-group-toggle').getBoundingClientRect()
    const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
    const t = c.querySelector('.ssg-col-group-title')
    const cs = getComputedStyle(t)
    const ls = getComputedStyle(c.querySelector('.ssg-col-group-label'))
    const bs = getComputedStyle(c.querySelector('.ssg-col-group-toggle'))
    return { hit: hit.tagName + '.' + hit.className, titleOverflow: cs.overflow, titleMinW: cs.minWidth, titleFlex: cs.flex, labelOverflow: ls.overflow, labelDisplay: ls.display, btnOpacity: bs.opacity, btnVis: bs.visibility, btnBg: bs.backgroundColor }
  })))
  // ボタンを押せるか
  const b = await L.rectOf(page, L.groupSel('w2') + ' .ssg-col-group-toggle')
  await page.mouse.click(b.cx, b.cy); await page.waitForTimeout(300)
  console.log('after click closed:', JSON.stringify((await L.state(page)).closedColumnGroups))
  await browser.close()
})()
