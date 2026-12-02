const { chromium } = require('playwright')
const path = require('path')
const SHOTS = path.join(__dirname, 'shots')
async function open(url = 'http://localhost:5653/', opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: opts.dsf ?? 1, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...(opts.context || {}) })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(url)
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 })
  await page.waitForTimeout(300)
  return { browser, context, page, logs }
}
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(SHOTS, name + '.png'), ...opts })
// 番号 (code) の行を見つけてセルを返す
async function cellBox(page, rowKey, colKey) {
  const el = page.locator(`[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first()
  return el
}
module.exports = { open, shot, cellBox, SHOTS }
async function getRow(page, id) {
  return page.evaluate((id) => {
    const r = window.__app.rows().find((x) => x.id === id)
    return r ? JSON.parse(JSON.stringify(r)) : null
  }, id)
}
async function changes(page) {
  return page.evaluate(() => {
    const c = window.__app.grid().getChanges()
    return JSON.parse(JSON.stringify({ rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => ({ rowKey: r.rowKey, columnKeys: r.columnKeys, row: r.row, original: r.original })) }))
  })
}
async function activeDesc(page) {
  return page.evaluate(() => {
    const a = document.activeElement
    const id = a && a.getAttribute('aria-activedescendant')
    const el = id && document.getElementById(id)
    return { id, text: el ? el.textContent : null, active: a ? a.className : null }
  })
}
async function popText(page) {
  return page.evaluate(() => [...document.querySelectorAll('.ssg-select-editor-popover')].map((p) => p.innerText).join('\n---\n'))
}
const cell = (page, id, col) => page.locator(`[data-row-key="${id}"] [data-ssg-col-key="${col}"]`).first()
module.exports.getRow = getRow
module.exports.changes = changes
module.exports.activeDesc = activeDesc
module.exports.popText = popText
module.exports.cell = cell
async function show(page, id, col) {
  await page.evaluate(({ id, col }) => {
    const g = window.__app.grid()
    g.scrollToCell(g.getViewRowIndex(id), g.getColIndex(col), { align: 'center' })
  }, { id, col })
  await page.waitForTimeout(150)
  return cell(page, id, col)
}
module.exports.show = show
