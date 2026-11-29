const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1500 })
  // aria
  const aria = () => page.evaluate(() => { const g = document.querySelector('[role=grid]'); const h9 = document.querySelector('.ssg-header-row [data-ssg-col-key="d9"]'); const c9 = document.querySelector('.ssg-body-row[data-row-index="0"] [data-ssg-col-key="d9"]'); const wd = document.querySelector('.ssg-header-row [data-ssg-col-key="workDays"]'); return `colcount=${g.getAttribute('aria-colcount')} d9 hdr=${h9?.getAttribute('aria-colindex')} cell=${c9?.getAttribute('aria-colindex')} workDays=${wd?.getAttribute('aria-colindex')} w3=${document.querySelector('[data-ssg-col-group="w3"]').getAttribute('aria-colindex')}+${document.querySelector('[data-ssg-col-group="w3"]').getAttribute('aria-colspan')} summary=${document.querySelector('[data-ssg-col-group="summary"]').getAttribute('aria-colindex')}` })
  console.log('aria open  ', await aria())
  await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w2', false)); await page.waitForTimeout(300)
  console.log('aria closed', await aria())
  // find
  await L.clickCell(page, 0, 'd1')
  await page.keyboard.press('Control+f'); await page.waitForTimeout(300)
  await page.keyboard.type('夜'); await page.waitForTimeout(800)
  const findText = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent)
  await page.evaluate(() => window.__g6.grid().setColumnGroupOpen('w2', true)); await page.waitForTimeout(800)
  const findText2 = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent)
  console.log('find closed:', findText, ' / open:', findText2)
  await page.keyboard.press('Escape')
  // 列を減らして groups はそのまま(d29, d30 を消す)
  logs.length = 0
  await page.evaluate(() => window.__g6.setCols(window.__g6.cols().filter((c) => c.key !== 'd29' && c.key !== 'd30'))); await page.waitForTimeout(500)
  console.log('--- after removing d29,d30 from columns only')
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  console.log('groups', JSON.stringify((await L.groupInfo(page)).map((g) => g.key + ':' + g.colindex + '+' + g.colspan)))
  // key を変える
  logs.length = 0
  await page.evaluate(() => window.__g6.setCols(window.__g6.cols().map((c) => c.key === 'd16' ? { ...c, key: 'd16x' } : c))); await page.waitForTimeout(500)
  console.log('--- after renaming d16 -> d16x')
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  console.log('groups', JSON.stringify((await L.groupInfo(page)).map((g) => g.key + ':' + g.colindex + '+' + g.colspan)))
  await shot('29-renamed', { clip: { x: 0, y: 40, width: 1400, height: 200 } })
  await browser.close()
})()
