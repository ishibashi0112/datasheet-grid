const { chromium } = require('playwright')
const path = require('path')
const SHOTS = path.join(__dirname, '..', 'shots')
const BASE = process.env.BASE || 'http://localhost:5763/'

async function open(query = '', opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 800 }, deviceScaleFactor: opts.dsf || 1, ...(opts.context || {}) })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(BASE + query)
  await page.waitForFunction(() => document.querySelectorAll('.ssg-body-cell').length > 20 && !document.querySelector('[aria-busy="true"]'), null, { timeout: 30000 })
  await page.waitForTimeout(300)
  return { browser, context, page, logs }
}

async function shot(page, name, opts = {}) {
  const p = path.join(SHOTS, name + '.png')
  await page.screenshot({ path: p, ...opts })
  return p
}

// セルの要素(行キー × 列キー)。描かれている要素を返す
async function cellBox(page, rowKey, colKey) {
  return page.evaluate(([rk, ck]) => {
    const row = [...document.querySelectorAll(`[data-row-key="${CSS.escape(rk)}"]`)]
    for (const r of row) {
      const c = r.querySelector(`[data-col-key="${CSS.escape(ck)}"]`) || r.querySelector(`[data-column-key="${CSS.escape(ck)}"]`)
      if (c) { const b = c.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } }
    }
    return null
  }, [rowKey, colKey])
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const g = window.__grid
    const st = g?.getState?.()
    const ac = document.querySelector('.ssg-active-cell, [data-ssg-active-cell]')
    return { bar: document.querySelector('.ssg-bottom-bar, .ssg-status-bar')?.textContent?.slice(0, 200) }
  })
}

module.exports = { open, shot, cellBox, activeInfo, SHOTS, BASE }

async function st(page) {
  return page.evaluate(() => {
    const g = window.__grid
    const sp = g.getScrollPosition?.()
    return { active: g.getActiveCell(), sel: g.getSelection(), scroll: sp }
  })
}
// 押した所の要素の情報
async function hit(page, x, y) {
  return page.evaluate(([x, y]) => {
    const e = document.elementFromPoint(x, y)
    const cell = e?.closest('.ssg-body-cell, .ssg-header-cell, [role="gridcell"]')
    const row = e?.closest('[data-row-key]')
    return { tag: e?.tagName, cls: e?.className?.toString().slice(0, 80), cellCol: cell?.getAttribute('data-ssg-col-key'), rowKey: row?.getAttribute('data-row-key'), rowSpan: cell?.getAttribute('data-ssg-row-span'), text: cell?.textContent?.slice(0, 40) }
  }, [x, y])
}
async function spannedRect(page, colKey, text) {
  return page.evaluate(([ck, t]) => {
    const cells = [...document.querySelectorAll(`.ssg-body-cell--spanned[data-ssg-col-key="${ck}"]`)].filter(c => !t || c.textContent.includes(t))
    return cells.map(c => { const b = c.getBoundingClientRect(); const row = c.closest('[data-row-key]'); return { x: b.x, y: b.y, w: b.width, h: b.height, rowKey: row?.getAttribute('data-row-key'), rs: c.getAttribute('data-ssg-row-span'), text: c.textContent } })
  }, [colKey, text])
}
async function bodyRect(page) {
  return page.evaluate(() => { const v = document.querySelector('.ssg-viewport, .ssg-body, .ssg-scroll-container') ; const b = (v || document.querySelector('.ssg-root')).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, cls: v?.className } })
}
module.exports.st = st
module.exports.hit = hit
module.exports.spannedRect = spannedRect
module.exports.bodyRect = bodyRect

async function logSince(page, n) {
  return page.evaluate((n) => window.__rowsLog.slice(n), n)
}
async function logLen(page) { return page.evaluate(() => window.__rowsLog.length) }
async function rowsAt(page, keys, fields) {
  return page.evaluate(([keys, fields]) => { const m = new Map(window.__rows().map(r => [r.id, r])); return keys.map(k => { const r = m.get(k); return r ? fields.map(f => r[f]) : null }) }, [keys, fields])
}
// 表示行 vr の列 ck の所の点(結合なら結合の中で vr の行の高さの所)
async function cellCenter(page, viewRow, colKey) {
  return page.evaluate(([vr, ck]) => {
    const rowEls = [...document.querySelectorAll(`.ssg-body-row[data-row-index="${vr}"]`)]
    if (!rowEls.length) return null
    const rb = rowEls[0].getBoundingClientRect()
    // 列の x はヘッダーから
    const hc = document.querySelector(`.ssg-header-cell[data-ssg-col-key="${ck}"]`)
    if (!hc) return null
    const hb = hc.getBoundingClientRect()
    return { x: hb.left + Math.min(hb.width / 2, 40), y: rb.top + rb.height / 2 }
  }, [viewRow, colKey])
}
module.exports.logSince = logSince
module.exports.logLen = logLen
module.exports.rowsAt = rowsAt
module.exports.cellCenter = cellCenter
