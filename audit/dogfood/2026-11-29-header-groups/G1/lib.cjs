const { chromium } = require('/opt/node-tools/node_modules/playwright')
const path = require('path')
const SHOTS = path.join(__dirname, 'shots')
async function open(opts = {}) {
  const url = opts.url ?? 'http://127.0.0.1:5601/'
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: opts.viewport ?? { width: 1400, height: 800 }, deviceScaleFactor: 1, ...(opts.context ?? {}) })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  if (opts.clearStorage !== false) {
    await page.addInitScript(() => { if (!sessionStorage.getItem('__keep')) { localStorage.clear(); } })
  }
  await page.goto(url)
  await page.waitForSelector('.ssg-col-group-cell')
  await page.waitForTimeout(500)
  return { browser, context, page, logs, shot: (name, o = {}) => page.screenshot({ path: path.join(SHOTS, name + '.png'), ...o }) }
}
async function groupCells(page) {
  return page.$$eval('.ssg-col-group-cell', (els) => els.map((e) => {
    const r = e.getBoundingClientRect()
    return { key: e.getAttribute('data-ssg-col-group'), text: e.textContent, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), cls: e.className, colspan: e.getAttribute('aria-colspan'), colindex: e.getAttribute('aria-colindex') }
  }))
}
async function headerCells(page) {
  return page.$$eval('.ssg-header-cell:not(.ssg-col-group-cell)', (els) => els.map((e) => {
    const r = e.getBoundingClientRect()
    return { key: e.getAttribute('data-col-key') ?? e.getAttribute('data-column-key'), text: e.textContent, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
  }))
}
module.exports = { open, groupCells, headerCells, SHOTS }
async function cellCenter(page, rowAria, key) {
  return page.evaluate(([rowAria, key]) => {
    const cs = [...document.querySelectorAll(`[role="row"][aria-rowindex="${rowAria}"] [data-ssg-col-key="${key}"]`)]
    const c = cs.find((e) => e.getBoundingClientRect().width > 0)
    if (!c) return null
    const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, l: r.x, r: r.right }
  }, [rowAria, key])
}
async function gstate(page) {
  return page.evaluate(() => ({ active: window.__grid.getActiveCell(), sel: window.__grid.getSelection(), scroll: window.__grid.getScrollPosition(), closed: window.__grid.getState().closedColumnGroups, activeText: document.querySelector('[data-testid=active]').textContent, nEvents: (window.__events || []).length, lastEvent: (window.__events || []).at(-1) }))
}
async function colKeyAt(page, idx) {
  return page.evaluate((idx) => { const st = window.__grid.getState(); return null }, idx)
}
module.exports.cellCenter = cellCenter
module.exports.gstate = gstate
async function openColumnMenu(page, key) {
  const hb = await page.evaluate((key) => { const e = [...document.querySelectorAll(`.ssg-header-cell[data-ssg-col-key="${key}"]`)].find((x) => x.getBoundingClientRect().width > 0); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } }, key)
  await page.mouse.move(hb.x + hb.w / 2, hb.y + hb.h / 2)
  await page.waitForTimeout(150)
  const bb = await page.evaluate((key) => { const e = [...document.querySelectorAll(`.ssg-header-cell[data-ssg-col-key="${key}"] button[aria-haspopup="menu"]`)].find((x) => x.getBoundingClientRect().width > 0); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, key)
  await page.mouse.click(bb.x, bb.y)
  await page.waitForTimeout(400)
}
async function clickMenuItem(page, text) {
  const it = page.locator('[role="menuitem"], [role="menuitemradio"]', { hasText: text }).first()
  const b = await it.boundingBox()
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  await page.waitForTimeout(400)
}
module.exports.openColumnMenu = openColumnMenu
module.exports.clickMenuItem = clickMenuItem
async function groupBox(page, key, which = 0) {
  return page.evaluate(([key, which]) => {
    const es = [...document.querySelectorAll(`[data-ssg-col-group="${key}"]`)]
    const e = es[which]; if (!e) return null
    const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2, r: r.right, n: es.length }
  }, [key, which])
}
module.exports.groupBox = groupBox
// visible portion of an element in the center pane (between left pinned and right pinned panes)
async function visPart(page, selector, idx = 0) {
  return page.evaluate(([selector, idx]) => {
    const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect()
    const lefts = [...document.querySelectorAll('[data-pane="left"]')].map(e => e.getBoundingClientRect()).filter(r => r.width > 0)
    const rights = [...document.querySelectorAll('[data-pane="right"]')].map(e => e.getBoundingClientRect()).filter(r => r.width > 0)
    const L = lefts.length ? Math.max(...lefts.map(r => r.right)) : sc.left
    const R = rights.length ? Math.min(...rights.map(r => r.left)) : sc.right
    const es = [...document.querySelectorAll(selector)].filter(e => e.getBoundingClientRect().width > 0)
    const e = es[idx]; if (!e) return null
    const r = e.getBoundingClientRect()
    const x0 = Math.max(r.left, L), x1 = Math.min(r.right, R)
    return { L, R, x0, x1, cx: (x0 + x1) / 2, cy: r.top + r.height / 2, visible: x1 - x0 }
  }, [selector, idx])
}
module.exports.visPart = visPart
