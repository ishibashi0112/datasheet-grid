const { chromium } = require('playwright')
const path = require('path')
const SHOTS = path.join(__dirname, '..', 'shots')
async function open(url, opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 800 }, deviceScaleFactor: 1, ...(opts.context || {}) })
  if (opts.clipboard) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`))
  if (opts.init) await page.addInitScript(opts.init)
  await page.goto(url)
  await page.waitForSelector('.ssg-root', { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(opts.wait ?? 800)
  const shot = async (name, o = {}) => { const p = path.join(SHOTS, name + '.png'); await page.screenshot({ path: p, ...o }); return p }
  return { browser, context, page, logs, shot }
}
module.exports = { open, SHOTS }
async function rectOf(page, sel) {
  return page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 } }, sel)
}
const cellSel = (row, key) => `.ssg-body-row[data-row-index="${row}"] .ssg-body-cell[data-ssg-col-key="${key}"]`
const groupSel = (key) => `.ssg-col-group-cell[data-ssg-col-group="${key}"]`
const headSel = (key) => `.ssg-header-row .ssg-header-cell[data-ssg-col-key="${key}"]`
async function clickCell(page, row, key, opts) { const r = await rectOf(page, cellSel(row, key)); if (!r) throw new Error('no cell ' + row + ' ' + key); await page.mouse.click(r.cx, r.cy, opts); return r }
async function state(page) { return page.evaluate(() => { const g = window.__g6.grid(); return g ? { ...g.getState(), sel: g.getSelection(), active: g.getActiveCell(), scroll: g.getScrollPosition() } : null }) }
async function scrollTo(page, left, top) { await page.evaluate(([l, t]) => { const s = document.querySelector('.ssg-scroll-container'); if (l != null) s.scrollLeft = l; if (t != null) s.scrollTop = t }, [left, top]); await page.waitForTimeout(250) }
async function visibleHeaders(page) { return page.evaluate(() => [...document.querySelectorAll('.ssg-header-row .ssg-header-cell[data-ssg-col-key]')].map((c) => c.getAttribute('data-ssg-col-key'))) }
async function groupInfo(page) { return page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((c) => { const r = c.getBoundingClientRect(); const l = c.querySelector('.ssg-col-group-label')?.getBoundingClientRect(); return { key: c.dataset.ssgColGroup, x: Math.round(r.x), w: Math.round(r.width), y: Math.round(r.y), labelX: l && Math.round(l.x), labelW: l && Math.round(l.width), closed: c.classList.contains('ssg-col-group-cell--closed'), mount: c.querySelector('[data-mount]')?.dataset.mount, colspan: c.getAttribute('aria-colspan'), colindex: c.getAttribute('aria-colindex') } })) }
module.exports.rectOf = rectOf; module.exports.cellSel = cellSel; module.exports.groupSel = groupSel; module.exports.headSel = headSel; module.exports.clickCell = clickCell; module.exports.state = state; module.exports.scrollTo = scrollTo; module.exports.visibleHeaders = visibleHeaders; module.exports.groupInfo = groupInfo
async function drag(page, from, to, { steps = 8, beforeUp, hold } = {}) {
  await page.mouse.move(from.x, from.y)
  await page.waitForTimeout(150)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) { await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps); await page.waitForTimeout(30) }
  await page.waitForTimeout(150)
  if (beforeUp) await beforeUp()
  if (hold !== 'noUp') await page.mouse.up()
  await page.waitForTimeout(400)
}
async function hoverAndGrip(page, sel) {
  const r = await rectOf(page, sel)
  await page.mouse.move(r.cx, r.cy)
  await page.waitForTimeout(250)
  const g = await rectOf(page, sel + ' .ssg-header-grip')
  return g
}
module.exports.drag = drag; module.exports.hoverAndGrip = hoverAndGrip
