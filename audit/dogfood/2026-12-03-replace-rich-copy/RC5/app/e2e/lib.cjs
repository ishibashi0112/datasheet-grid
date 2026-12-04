// 共通: ブラウザを開き、コンソールとページの例外を集める
const { chromium } = require('playwright')
const SHOTS = __dirname + '/../../shots'
async function open(url, opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: opts.dpr ?? 1, ...opts.context })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`))
  await page.goto(url)
  await page.waitForSelector('.ssg-body-cell')
  await page.waitForTimeout(300)
  return { browser, context, page, logs }
}
const shot = (page, name, opts = {}) => page.screenshot({ path: `${SHOTS}/${name}.png`, ...opts })
// 指定の行・列のセル(data-row-key / data-col-key)
async function cellText(page, rowKey, colKey) {
  return page.evaluate(([r, c]) => {
    const el = document.querySelector(`[data-row-key="${r}"] [data-col-key="${c}"]`) || document.querySelector(`.ssg-body-row[data-row-key="${r}"] .ssg-body-cell[data-column-key="${c}"]`)
    return el ? el.textContent : null
  }, [rowKey, colKey])
}
module.exports = { open, shot, cellText, SHOTS }
