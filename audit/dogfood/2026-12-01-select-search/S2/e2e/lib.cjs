const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://127.0.0.1:5612/'
async function open(opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 820 }, deviceScaleFactor: 1, ...opts.context })
  if (opts.clipboard) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`))
  await page.goto(BASE + (opts.query || ''))
  await page.waitForSelector('.ssg-root')
  // 最初のブロックが届くまで待つ
  await page.waitForFunction(() => document.querySelector('[data-row-key="1"]'), null, { timeout: 15000 })
  if (opts.deterministic !== false) {
    await page.evaluate(() => { window.__s2.config.optionFailRate = 0; window.__s2.config.writeFailRate = 0 })
  }
  return { browser, context, page, logs }
}
// 表示中の行のセル(列キー)の中心をクリック
async function cellBox(page, rowKey, colKey) {
  const loc = page.locator(`[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first()
  return loc
}
async function clickCell(page, rowKey, colKey, opts = {}) {
  const loc = await cellBox(page, rowKey, colKey)
  const box = await loc.boundingBox()
  if (!box) throw new Error(`cell not found ${rowKey} ${colKey}`)
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, opts)
  return box
}
async function cellText(page, rowKey, colKey) {
  return (await (await cellBox(page, rowKey, colKey)).innerText()).trim()
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function stats(page) { return page.evaluate(() => JSON.parse(JSON.stringify({ supplier: window.__s2.stats.supplier, item: window.__s2.stats.item, optionLog: window.__s2.stats.optionLog, updateRows: window.__s2.stats.updateRows }))) }
async function resetStats(page) {
  await page.evaluate(() => { const s = window.__s2.stats; for (const k of ['supplier', 'item']) Object.assign(s[k], { calls: 0, ok: 0, failed: 0, aborted: 0 }); s.optionLog.length = 0; s.updateRows.length = 0; s.getRows.length = 0 })
}
async function listboxState(page) {
  return page.evaluate(() => {
    const input = document.querySelector('[role="combobox"]')
    const lb = document.querySelector('[role="listbox"]')
    const opts = [...document.querySelectorAll('[role="option"]')].map((o) => ({ id: o.id, text: o.textContent, sel: o.getAttribute('aria-selected'), size: o.getAttribute('aria-setsize'), pos: o.getAttribute('aria-posinset') }))
    const status = [...document.querySelectorAll('[role="status"],[role="alert"]')].map((e) => ({ role: e.getAttribute('role'), text: e.textContent, cls: e.className }))
    return {
      input: input ? { value: input.value, expanded: input.getAttribute('aria-expanded'), active: input.getAttribute('aria-activedescendant'), focused: document.activeElement === input } : null,
      listbox: !!lb,
      options: opts.slice(0, 12),
      optionCount: opts.length,
      status,
    }
  })
}
module.exports = { open, clickCell, cellText, cellBox, sleep, stats, resetStats, listboxState, BASE }
