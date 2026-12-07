const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://127.0.0.1:5773'
async function open(query = '', opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: opts.dsf || 1, ...(opts.context || {}) })
  if (opts.clipboard) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(`[${m.type()}] ${m.text()}`) })
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(`${BASE}/${query}`)
  await page.waitForFunction(() => document.querySelector('.ssg-root') && !document.querySelector('.ssg-root--loading') && document.querySelectorAll('.ssg-body-row').length > 3, null, { timeout: 60000 })
  await page.waitForTimeout(300)
  return { browser, context, page, logs }
}
const cellSel = (key) => `.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"]`
async function filterInput(page, key) { return page.locator(`${cellSel(key)} .ssg-header-filter-input`) }
async function state(page) { return page.evaluate(() => window.__app.grid().getState().filters) }
async function counts(page) { return page.evaluate(() => window.__app.grid().getRowCounts()) }
async function logLen(page) { return page.evaluate(() => window.__app.filterLog.length) }
async function active(page) {
  return page.evaluate(() => {
    const a = document.activeElement
    if (!a) return null
    const cell = a.closest('[data-ssg-header-filter-key]')
    return { tag: a.tagName, cls: a.className, aria: a.getAttribute('aria-label'), hf: cell?.getAttribute('data-ssg-header-filter-key') ?? null }
  })
}
async function activeCell(page) {
  return page.evaluate(() => {
    const ad = document.querySelector('[aria-activedescendant]')?.getAttribute('aria-activedescendant')
    const a = (ad && document.getElementById(ad)) || document.querySelector('.ssg-body-cell[aria-selected=true]')
    return a ? { row: a.closest('[aria-rowindex]')?.getAttribute('aria-rowindex'), col: a.getAttribute('data-ssg-col-key') ?? a.getAttribute('aria-colindex'), text: a.textContent } : null
  })
}
module.exports = { open, cellSel, filterInput, state, counts, logLen, active, activeCell, BASE }
