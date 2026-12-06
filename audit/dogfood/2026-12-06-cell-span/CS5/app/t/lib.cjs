const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://127.0.0.1:5765'
async function open(query = 'fail=0', opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 800 }, deviceScaleFactor: opts.dsf || 1, ...(opts.context || {}) })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(`${BASE}/?${query}`)
  if (!opts.noWait) await waitLoaded(page)
  return { browser, context, page, logs }
}
async function waitLoaded(page) {
  await page.waitForFunction(() => {
    const root = document.querySelector('.ssg-root')
    return root && !root.classList.contains('ssg-root--loading') && document.querySelectorAll('.ssg-body-cell').length > 10
  }, null, { timeout: 20000 })
  await page.waitForTimeout(300)
}
// 列のキーと行のキーでセルの要素(左上)を探す
async function cellBox(page, rowKey, colKey) {
  return page.evaluate(([rk, ck]) => {
    const cells = [...document.querySelectorAll(`.ssg-body-row[data-row-key="${rk}"] .ssg-body-cell`)]
    const el = cells.find((c) => c.getAttribute('data-col-key') === ck || c.dataset.colKey === ck)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  }, [rowKey, colKey])
}
async function active(page) {
  return page.evaluate(() => {
    const a = document.querySelector('.ssg-body-cell[aria-selected="true"].ssg-body-cell--active, .ssg-body-cell--active')
    if (!a) return null
    const row = a.closest('.ssg-body-row')
    return { rowKey: row && row.getAttribute('data-row-key'), col: a.getAttribute('aria-colindex'), text: a.textContent }
  })
}
module.exports = { open, waitLoaded, cellBox, active, BASE }

// 見えている行 × 列で、押した所(elementFromPoint)の文字がその行の値と合うか・結合の文字が見えている所の上にあるか
async function verifyView(page, opts = {}) {
  return page.evaluate((opts) => {
    const W = ['日', '月', '火', '水', '木', '金', '土']
    const fmtDate = (v) => { if (typeof v !== 'string' || !v) return ''; const [y, m, d] = v.split('-').map(Number); return `${m}/${d}(${W[new Date(y, m - 1, d).getDay()]})` }
    const disp = (row, key) => {
      const v = row[key]
      if (key === 'date') return fmtDate(v)
      if (key === 'confirmed') return ''
      return v == null ? '' : String(v)
    }
    const app = window.__app
    const grid = app.grid()
    const rows = app.rows()
    const byId = new Map(rows.map((r) => [r.id, r]))
    const sc = document.querySelector('.ssg-scroll-container')
    const scR = sc.getBoundingClientRect()
    const hdr = document.querySelector('.ssg-header-cell[data-ssg-col-key]')
    const headerBottom = hdr.getBoundingClientRect().bottom
    const bottomLimit = scR.bottom - 18 // 横のスクロールバーのぶん
    const cols = [...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return { key: h.getAttribute('data-ssg-col-key'), x: r.left + r.width / 2, l: r.left, r: r.right } })
    const colKeys = cols.map((c) => c.key)
    const range = grid.getVisibleRowRange()
    const sel = grid.getSelection()
    const sr = sel && (sel.range || (sel.ranges && sel.ranges[0]))
    const colIdx = Object.fromEntries(colKeys.map((k) => [k, grid.getColIndex(k)]))
    const problems = []
    let checked = 0
    for (let i = range.startIndex; i < range.endIndex; i++) {
      const key = grid.getRowKey(i)
      const row = byId.get(key)
      if (!row) continue
      const rowEls = [...document.querySelectorAll(`.ssg-body-row[data-row-key="${key}"]`)]
      const rEl = rowEls.find((e) => e.getAttribute('data-pane') === 'center') || rowEls[0]
      if (!rEl) { problems.push({ i, key, msg: 'no row element' }); continue }
      const rr = rEl.getBoundingClientRect()
      const y = rr.top + rr.height / 2
      if (y < headerBottom + 2 || y > bottomLimit) continue
      for (const c of cols) {
        if (c.x < scR.left + 2 || c.x > scR.right - 16) continue
        const el = document.elementFromPoint(c.x, y)
        const cell = el && el.closest('.ssg-body-cell')
        if (!cell) { problems.push({ i, key, col: c.key, msg: 'no cell at point', el: el && el.className }); continue }
        checked++
        let expected = disp(row, c.key)
        let expectedHostCol = c.key
        if (row.closed && (c.key === 'staff' || c.key === 'kind')) { expected = disp(row, 'slot'); expectedHostCol = 'slot' }
        if (row.closed && (c.key === 'confirmed' || c.key === 'phone')) { expected = disp(row, 'note'); expectedHostCol = 'note' }
        const got = (cell.querySelector('.ssg-cell-value')?.textContent ?? cell.textContent).trim()
        const hostCol = cell.getAttribute('data-ssg-col-key')
        if (hostCol !== expectedHostCol) problems.push({ i, key, col: c.key, msg: 'host col', hostCol, expectedHostCol })
        if (c.key !== 'confirmed' && got !== expected) problems.push({ i, key, col: c.key, msg: 'text', got, expected })
        if (c.key === 'confirmed' && !row.closed) {
          const cb = cell.querySelector('[role=checkbox]')
          if (!cb) problems.push({ i, key, col: c.key, msg: 'no checkbox' })
          else if ((cb.getAttribute('aria-checked') === 'true') !== row.confirmed) problems.push({ i, key, col: c.key, msg: 'checkbox state', got: cb.getAttribute('aria-checked'), expected: row.confirmed })
        }
        if (opts.checkSelection && sr) {
          const ci = colIdx[c.key]
          const inR = i >= Math.min(sr.start.row, sr.end.row) && i <= Math.max(sr.start.row, sr.end.row) && ci >= Math.min(sr.start.col, sr.end.col) && ci <= Math.max(sr.start.col, sr.end.col)
          const sel = cell.getAttribute('aria-selected') === 'true'
          if (inR !== sel) problems.push({ i, key, col: c.key, msg: 'selection', inR, sel })
        }
        // 結合の文字が見えている所にあるか
        const content = cell.querySelector('.ssg-cell-span-content')
        if (content) {
          const cr = content.getBoundingClientRect()
          const cellR = cell.getBoundingClientRect()
          const visTop = Math.max(cellR.top, headerBottom)
          const pushedByBottom = Math.abs(cr.bottom - cellR.bottom) < 1.5
          if ((cr.top < visTop - 1.5 && !pushedByBottom) || cr.bottom > cellR.bottom + 1.5) problems.push({ i, key, col: c.key, msg: 'span content not in visible part', contentTop: cr.top, visTop, cellTop: cellR.top, cellBottom: cellR.bottom })
        }
      }
    }
    return { checked, problems: problems.slice(0, 30), nProblems: problems.length, range, scrollTop: sc.scrollTop }
  }, opts)
}
module.exports.verifyView = verifyView
