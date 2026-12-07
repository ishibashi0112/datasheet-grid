const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5774'

async function open(query = '', opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: opts.width || 1600, height: opts.height || 900 }, deviceScaleFactor: opts.dsf || 1, colorScheme: opts.colorScheme || 'light' })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(BASE + '/' + query)
  await page.waitForSelector('.ssg-header-filter-row', { timeout: 15000 })
  return { browser, context, page, logs }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 問い合わせが止まり(pending が無く)、最後の問い合わせから ms 経つまで待つ
async function settle(page, ms = 900, timeout = 15000) {
  await sleep(ms)
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const s = await page.evaluate(() => {
      const l = window.__hf4.requestLog
      const pending = l.filter((r) => r.status === 'pending').length
      const last = l.length ? l[l.length - 1].at : 0
      return { pending, since: performance.now() - last }
    })
    if (s.pending === 0 && s.since > ms) return
    await sleep(100)
  }
}

async function reqCount(page) {
  return page.evaluate(() => window.__hf4.requestLog.length)
}
async function lastReq(page) {
  return page.evaluate(() => {
    const l = window.__hf4.requestLog
    return l[l.length - 1]
  })
}
async function lastOk(page) {
  return page.evaluate(() => [...window.__hf4.requestLog].reverse().find((r) => r.status === 'ok'))
}
async function state(page) {
  return page.evaluate(() => window.__hf4.gridRef.current.getState())
}
function cellInput(page, key) {
  return page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"] input.ssg-header-filter-input`)
}
function hfCell(page, key) {
  return page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"]`)
}
async function activeInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement
    if (!a) return null
    const hf = a.closest('.ssg-header-filter-cell')
    return {
      tag: a.tagName,
      cls: a.className && String(a.className).slice(0, 80),
      aria: a.getAttribute('aria-label'),
      hfKey: hf ? hf.getAttribute('data-ssg-header-filter-key') : null,
      value: 'value' in a ? a.value : undefined,
      testid: a.getAttribute('data-testid'),
    }
  })
}
async function activeCell(page) {
  return page.evaluate(() => {
    const s = window.__hf4.gridRef.current.getState()
    const el = document.querySelector('.ssg-body-cell--active, [data-ssg-active-cell], .ssg-active-cell')
    return el ? el.getAttribute('data-col-key') + '@' + el.closest('[data-row-key]')?.getAttribute('data-row-key') : null
  })
}
async function barCell(page) {
  return page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].map((e) => e.textContent).filter((t) => /^(セル|範囲) /.test(t)).join(' '))
}
async function focusDesc(page) {
  return page.evaluate(() => {
    const a = document.activeElement
    const hf = a?.closest?.('.ssg-header-filter-cell')
    if (hf) return 'HF:' + hf.getAttribute('data-ssg-header-filter-key') + '(' + a.tagName.toLowerCase() + ')'
    if (a === document.body) return 'BODY'
    if (a?.closest?.('.ssg-filter-popover')) return 'POPOVER:' + (a.getAttribute('aria-label') || a.tagName)
    if (a?.closest?.('.ssg-ask')) return 'ASK:' + a.className
    if (a?.closest?.('.ssg-root')) return 'GRID:' + String(a.className).slice(0, 30)
    return (a?.getAttribute('data-testid') || a?.tagName)
  })
}
module.exports = { barCell, focusDesc, open, sleep, settle, reqCount, lastReq, lastOk, state, cellInput, hfCell, activeInfo, activeCell, BASE }
