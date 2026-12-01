// 点検の共通の道具
const { chromium } = require('playwright')
const path = require('path')

const SHOTS = path.join(__dirname, '..', 'shots')
const BASE = process.env.BASE || 'http://127.0.0.1:5625/'

async function launch(opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 800 },
    deviceScaleFactor: opts.dsf || 1,
    colorScheme: opts.colorScheme || 'light',
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => {
    const t = m.text()
    if (t.startsWith('[vite]')) return
    logs.push(`[${m.type()}] ${t.split('\n')[0]}`)
  })
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  return { browser, context, page, logs }
}

async function open(page, query = '') {
  await page.goto(BASE + query)
  await page.waitForSelector('.ssg-body-cell')
  await page.waitForTimeout(400)
}

// 描いている印と getChanges() の食い違いを数える
async function checkMarks(page, label = '') {
  const r = await page.evaluate(() => {
    const grid = window.__app.grid
    if (!grid) return { noGrid: true }
    const ch = grid.getChanges()
    const expected = new Map(ch.rows.map((r) => [String(r.rowKey), new Set(r.columnKeys)]))
    const errs = []
    let cells = 0
    let markedCells = 0
    const rows = document.querySelectorAll('.ssg-body-row[data-row-key]')
    for (const row of rows) {
      const key = row.getAttribute('data-row-key')
      const exp = expected.get(key)
      const rowUnsaved = row.classList.contains('ssg-body-row--unsaved')
      if (rowUnsaved !== !!exp) errs.push(`row ${key} pane=${row.dataset.pane} row--unsaved=${rowUnsaved} expected=${!!exp}`)
      const rh = row.querySelector('.ssg-row-header-cell')
      if (rh) {
        const has = rh.classList.contains('ssg-row-header-cell--unsaved')
        if (has !== !!exp) errs.push(`rowheader ${key} unsaved=${has} expected=${!!exp}`)
        const desc = rh.getAttribute('aria-description')
        if (!!exp !== (desc === '未保存の変更あり')) errs.push(`rowheader ${key} aria-description=${desc}`)
      }
      for (const cell of row.querySelectorAll('[data-ssg-col-key]')) {
        cells++
        const col = cell.getAttribute('data-ssg-col-key')
        const has = cell.classList.contains('ssg-body-cell--unsaved')
        const markEl = !!cell.querySelector('.ssg-unsaved-mark')
        const want = !!exp && exp.has(col)
        if (has) markedCells++
        if (has !== want || markEl !== want)
          errs.push(`cell ${key}/${col} class=${has} mark=${markEl} expected=${want} text=${cell.textContent}`)
        const desc = cell.getAttribute('aria-description') || ''
        if (want && !desc.includes('未保存')) errs.push(`cell ${key}/${col} aria-description=${desc}`)
        if (!want && desc.includes('未保存')) errs.push(`cell ${key}/${col} stale aria-description=${desc}`)
      }
    }
    const chip = document.querySelector('.ssg-bar-chip--unsaved')
    return {
      rowCount: ch.rowCount,
      cellCount: ch.cellCount,
      chip: chip ? chip.textContent : null,
      renderedRows: rows.length,
      cells,
      markedCells,
      errs,
    }
  })
  if (r.noGrid) {
    console.log(`  [marks ${label}] グリッドなし`)
    return r
  }
  const chipOk = r.rowCount === 0 ? r.chip === null : r.chip === `未保存 ${r.rowCount} 行・${r.cellCount} セル`
  const status = r.errs.length === 0 && chipOk ? 'OK' : 'NG'
  console.log(
    `  [marks ${label}] ${status} changes=${r.rowCount}行/${r.cellCount}セル chip=${JSON.stringify(r.chip)} 描画行=${r.renderedRows} 印=${r.markedCells}` +
      (r.errs.length ? `\n    ` + r.errs.slice(0, 8).join('\n    ') + (r.errs.length > 8 ? `\n    …ほか ${r.errs.length - 8}` : '') : ''),
  )
  r.ok = status === 'OK'
  return r
}

function cellSel(rowKey, colKey) {
  return `.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`
}

async function scrollTo(page, rowKey, colKey, align = 'center') {
  await page.evaluate(
    ({ rowKey, colKey, align }) => {
      const g = window.__app.grid
      const r = g.getViewRowIndex(rowKey)
      const c = g.getColIndex(colKey)
      g.scrollToCell(r, c, { align })
    },
    { rowKey, colKey, align },
  )
  await page.waitForTimeout(250)
}

async function clickCell(page, rowKey, colKey, opts = {}) {
  if (!opts.noScroll) await scrollTo(page, rowKey, colKey, 'auto')
  const box = await page.locator(cellSel(rowKey, colKey)).first().boundingBox()
  if (!box) throw new Error(`cell not found ${rowKey}/${colKey}`)
  const x = box.x + (opts.dx ?? box.width / 2)
  const y = box.y + (opts.dy ?? box.height / 2)
  if (opts.button === 'right') await page.mouse.click(x, y, { button: 'right' })
  else if (opts.double) await page.mouse.dblclick(x, y)
  else await page.mouse.click(x, y)
  await page.waitForTimeout(80)
  return box
}

// select 列: Enter で開いて label の候補を押す
async function pickShift(page, rowKey, colKey, label) {
  await clickCell(page, rowKey, colKey)
  await page.keyboard.press('Enter')
  await page.waitForSelector('[role="listbox"] [role="option"]', { timeout: 3000 })
  const opt = page.locator('[role="listbox"] [role="option"]', { hasText: new RegExp(`^${label}$`) }).first()
  await opt.click()
  await page.waitForTimeout(120)
}

async function typeText(page, rowKey, colKey, text) {
  await clickCell(page, rowKey, colKey)
  await page.keyboard.press('F2')
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type(text)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(120)
}

async function cellText(page, rowKey, colKey) {
  return page.locator(cellSel(rowKey, colKey)).first().textContent()
}

async function changes(page) {
  return page.evaluate(() => {
    const ch = window.__app.grid.getChanges()
    return { rowCount: ch.rowCount, cellCount: ch.cellCount, rows: ch.rows.map((r) => ({ key: r.rowKey, cols: r.columnKeys, vals: r.columnKeys.map((k) => [r.original[k], r.row[k]]) })) }
  })
}

module.exports = { launch, open, checkMarks, cellSel, scrollTo, clickCell, pickShift, typeText, cellText, changes, SHOTS }
