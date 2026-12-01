const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5624/'

async function open(opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...(opts.context || {}) })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(BASE + (opts.query || ''))
  await page.waitForSelector('.ssg-body-cell')
  await page.waitForTimeout(400)
  return { browser, context, page, logs }
}

// 描いている印と getChanges() を照らし合わせる
async function checkMarks(page, gridSelector = '.app-grid >> nth=0') {
  return page.evaluate(() => {
    const grid = window.__grid
    const changes = grid.getChanges()
    const expected = new Set()
    const rowsExpected = new Set()
    for (const r of changes.rows) {
      rowsExpected.add(String(r.rowKey))
      for (const c of r.columnKeys) expected.add(`${r.rowKey}|${c}`)
    }
    const root = document.querySelector('main .ssg-root')
    const drawn = new Set()
    const drawnRows = new Set()
    const extra = []
    const missing = []
    root.querySelectorAll('.ssg-body-row:not([aria-hidden="true"])').forEach((rowEl) => {
      const key = rowEl.getAttribute('data-row-key')
      rowEl.querySelectorAll('.ssg-body-cell[data-ssg-col-key]').forEach((cell) => {
        const col = cell.getAttribute('data-ssg-col-key')
        const k = `${key}|${col}`
        const marked = cell.classList.contains('ssg-body-cell--unsaved')
        if (marked) drawn.add(k)
        if (marked && !expected.has(k)) extra.push(k)
        if (!marked && expected.has(k)) missing.push(k)
      })
      const rh = rowEl.querySelector('.ssg-row-header-cell')
      if (rh) {
        const m = rh.classList.contains('ssg-row-header-cell--unsaved')
        if (m) drawnRows.add(key)
        if (m && !rowsExpected.has(key)) extra.push(`row:${key}`)
        if (!m && rowsExpected.has(key)) missing.push(`row:${key}`)
      }
    })
    return { rowCount: changes.rowCount, cellCount: changes.cellCount, drawn: drawn.size, drawnRows: drawnRows.size, extra, missing }
  })
}

async function reveal(page, rowKey, colKey, handle = '__grid') {
  await page.evaluate(([rowKey, colKey, handle]) => {
    const g = window[handle]
    const r = g.getViewRowIndex(rowKey)
    const c = g.getColIndex(colKey)
    if (r >= 0 && c >= 0) g.scrollToCell(r, c)
  }, [rowKey, colKey, handle])
  await page.waitForTimeout(150)
}

async function cellBox(page, rowKey, colKey, scope = 'main') {
  await reveal(page, rowKey, colKey, scope === 'main' ? '__grid' : '__dialogGrid')
  const loc = page.locator(`${scope} .ssg-body-row[data-row-key="${rowKey}"] .ssg-body-cell[data-ssg-col-key="${colKey}"]`).first()
  await loc.waitFor({ state: 'visible', timeout: 5000 })
  return loc.boundingBox()
}

async function clickCell(page, rowKey, colKey, opts = {}, scope = 'main') {
  const b = await cellBox(page, rowKey, colKey, scope)
  const { modifiers = [], ...rest } = opts
  for (const m of modifiers) await page.keyboard.down(m)
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, rest)
  for (const m of modifiers) await page.keyboard.up(m)
  return b
}

async function dblCell(page, rowKey, colKey, scope = 'main') {
  const b = await cellBox(page, rowKey, colKey, scope)
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2)
  return b
}

async function typeInCell(page, rowKey, colKey, text, scope = 'main') {
  await clickCell(page, rowKey, colKey, {}, scope)
  await page.keyboard.press('F2')
  await page.keyboard.press('Control+A')
  await page.keyboard.type(text)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(150)
}

module.exports = { open, checkMarks, cellBox, clickCell, dblCell, reveal, typeInCell, BASE }
