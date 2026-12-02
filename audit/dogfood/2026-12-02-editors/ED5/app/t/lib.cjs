const { chromium } = require('playwright')
const path = require('path')
const SHOTS = path.resolve(__dirname, '../../shots')
const BASE = process.env.BASE || 'http://localhost:5655/'

async function open(query = '', opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: opts.width || 1400, height: opts.height || 800 }, deviceScaleFactor: opts.dsf || 1, colorScheme: opts.colorScheme || 'light', ...(opts.context || {}) })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`))
  await page.goto(BASE + query)
  await page.waitForSelector('.ssg-root')
  await page.waitForTimeout(500)
  return { browser, context, page, logs }
}
async function shot(page, name, opts = {}) {
  const p = path.join(SHOTS, name + '.png')
  await page.screenshot({ path: p, ...opts })
  return p
}
// 見えている行のセルを、行のキーと列のキーで探す
async function cell(page, rowKey, colKey) {
  return page.locator(`[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first()
}
async function rowsNow(page) {
  return page.evaluate(() => JSON.parse(JSON.stringify(window.__rows())))
}
module.exports = { open, shot, cell, rowsNow, SHOTS, BASE }

// 見えているすべての行について、セルの中身が行のデータと合っているかを確かめる
async function checkVisible(page) {
  return page.evaluate(() => {
    const o = window.__options
    const lab = (list, v) => (list.find((x) => x.value === v) || { label: v }).label
    const byId = new Map(window.__rows().map((r) => [r.id, r]))
    const dt = (v) => (v ? String(v).replace('T', ' ') : '')
    const bad = []
    let checked = 0
    document.querySelectorAll('.ssg-body-row[data-row-key]').forEach((rowEl) => {
      const key = rowEl.getAttribute('data-row-key')
      const r = byId.get(key)
      if (!r) return
      const chips = (c) => [...c.querySelectorAll('.ssg-multi-select-chip-label')].map((e) => e.textContent)
      const text = (c) => (c.querySelector('.ssg-cell-value') ? c.querySelector('.ssg-cell-value').textContent : c.textContent)
      rowEl.querySelectorAll('[data-ssg-col-key]').forEach((c) => {
        const col = c.getAttribute('data-ssg-col-key')
        let exp, act
        if (col === 'attendees') { exp = r.attendees.map((v) => lab(o.people, v)).join('|'); act = chips(c).join('|') }
        else if (col === 'equipment') { exp = r.equipment.map((v) => lab(o.equipment, v)).join('|'); act = chips(c).join('|') }
        else if (col === 'createdAt') { exp = dt(r.createdAt); act = text(c) }
        else if (col === 'start' || col === 'end' || col === 'date' || col === 'title' || col === 'no') { exp = r[col] ?? ''; act = text(c) }
        else if (col === 'detail') {
          if (r.kind === '来客') { exp = (Array.isArray(r.detail) ? r.detail : []).map((v) => lab(o.guest, v)).join('|'); act = chips(c).join('|') }
          else if (r.kind === '定例') { exp = 'cb:' + (r.detail === true); const cb = c.querySelector('[role="checkbox"]'); act = cb ? 'cb:' + (cb.getAttribute('aria-checked') === 'true') : 'nocb:' + c.textContent }
          else if (r.kind === '仮押さえ') { exp = dt(r.detail); act = text(c) }
          else { exp = r.detail == null ? '' : String(r.detail); act = text(c) }
          // 来客でない行にチップ、定例でない行にチェックボックスが残っていないか
          if (r.kind !== '来客' && c.querySelector('.ssg-multi-select-chips')) bad.push(`${key} detail: stray chips (${r.kind})`)
          if (r.kind !== '定例' && c.querySelector('[role="checkbox"]')) bad.push(`${key} detail: stray checkbox (${r.kind})`)
        } else return
        checked++
        if (exp !== act) bad.push(`${key} ${col}: exp=${JSON.stringify(exp)} act=${JSON.stringify(act)}`)
      })
    })
    return { checked, bad }
  })
}
module.exports.checkVisible = checkVisible

// セルを見える所へ出してから本物のマウスで押す
async function clickCell(page, rowKey, colKey, opts = {}) {
  await page.evaluate(([rk, ck]) => {
    const g = window.__grid
    const r = g.getViewRowIndex(rk)
    const c = g.getColIndex(ck)
    g.scrollToCell ? g.scrollToCell(r, c) : g.selectCell(r, c, { scrollIntoView: true })
  }, [rowKey, colKey])
  await page.waitForTimeout(150)
  const loc = page.locator(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first()
  const box = await loc.boundingBox()
  if (!box) throw new Error('cell not visible ' + rowKey + ' ' + colKey)
  const x = box.x + (opts.dx ?? box.width / 2), y = box.y + box.height / 2
  if (opts.dbl) await page.mouse.dblclick(x, y)
  else await page.mouse.click(x, y)
  await page.waitForTimeout(80)
  return box
}
async function rowOf(page, key) {
  return page.evaluate((k) => JSON.parse(JSON.stringify(window.__rows().find((r) => r.id === k) ?? null)), key)
}
async function popupHtml(page) {
  return page.evaluate(() => {
    const els = [...document.querySelectorAll('body > *')].filter((e) => e.id !== 'root')
    return els.map((e) => e.outerHTML.slice(0, 2500)).join('\n---\n')
  })
}
async function editorHtml(page) {
  return page.evaluate(() => { const a = document.activeElement; return a ? a.outerHTML.slice(0, 800) + '\nPARENT: ' + (a.parentElement ? a.parentElement.outerHTML.slice(0, 1500) : '') : 'none' })
}
module.exports.clickCell = clickCell
module.exports.rowOf = rowOf
module.exports.popupHtml = popupHtml
module.exports.editorHtml = editorHtml
