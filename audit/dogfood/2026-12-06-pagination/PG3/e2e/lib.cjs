const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5683'
const SHOTS = __dirname + '/../shots/'

async function open(query = '', opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    ...(opts.context || {}),
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => {
    if (m.type() === 'warning' || m.type() === 'error') logs.push(`[${m.type()}] ${m.text()}`)
  })
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  if (opts.clearState !== false) {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__kept')) {
        localStorage.clear()
        sessionStorage.setItem('__kept', '1')
      }
    })
  }
  await page.goto(BASE + '/' + query)
  return { browser, context, page, logs }
}

async function waitLoaded(page) {
  await page.waitForFunction(() => window.__app && window.__app.rows().length > 0 && !document.querySelector('.ssg-root--loading'), null, { timeout: 30000 })
  await page.waitForTimeout(300)
}

const pageInfo = (page) => page.evaluate(() => window.__grid.getPageInfo())

// 見えている行の aria-rowindex と行番号
async function visibleRows(page) {
  return page.evaluate(() => {
    const out = []
    const seen = new Set()
    for (const row of document.querySelectorAll('[role="row"][aria-rowindex]')) {
      const idx = row.getAttribute('aria-rowindex')
      const key = row.getAttribute('data-row-key')
      if (seen.has(idx + ':' + key)) continue
      seen.add(idx + ':' + key)
      const header = row.querySelector('.ssg-row-header-cell')
      out.push({ idx: Number(idx), key, header: header ? header.textContent.trim() : null })
    }
    return out
  })
}

async function cellBox(page, rowKey, colKey) {
  return page.evaluate(([rk, ck]) => {
    const el = document.querySelector(`[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`) ||
      document.querySelector(`[data-row-key="${rk}"][data-ssg-col-key="${ck}"]`)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, text: el.textContent }
  }, [String(rowKey), colKey])
}

module.exports = { open, waitLoaded, pageInfo, visibleRows, cellBox, SHOTS, BASE }
