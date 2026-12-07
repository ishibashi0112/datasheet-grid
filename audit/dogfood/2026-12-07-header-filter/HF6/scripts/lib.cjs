const fs = require('fs')
const path = require('path')

function makeRecorder(page, outDir) {
  fs.mkdirSync(outDir, { recursive: true })
  const consoleMsgs = []
  page.on('console', (m) => {
    const t = m.text()
    if (/\[vite\]|React DevTools/.test(t)) return
    consoleMsgs.push({ type: m.type(), text: t })
  })
  page.on('pageerror', (e) => consoleMsgs.push({ type: 'pageerror', text: e.message }))
  let counter = 0
  const snap = async (name, opts = {}) => {
    await page.waitForTimeout(opts.wait ?? 600)
    counter++
    const id = `${String(counter).padStart(3, '0')}-${name}`
    await page.screenshot({ path: path.join(outDir, `${id}.png`), animations: 'disabled', caret: 'hide' })
    const data = await page.evaluate(() => {
      const ae = document.activeElement
      const describe = (el) => {
        if (!el) return null
        const cell = el.closest?.('[data-ssg-col-key]')
        const row = el.closest?.('[data-row-key]')
        return {
          tag: el.tagName,
          role: el.getAttribute('role'),
          label: el.getAttribute('aria-label'),
          cls: el.className && typeof el.className === 'string' ? el.className.split(' ').slice(0, 3).join(' ') : '',
          col: cell?.getAttribute('data-ssg-col-key') ?? null,
          row: row?.getAttribute('data-row-key') ?? null,
          text: (el.value ?? el.textContent ?? '').slice(0, 40),
        }
      }
      const body = document.body.cloneNode(true)
      body.querySelectorAll('script').forEach((s) => s.remove())
      const log = window.__log.splice(0)
      const asks = window.__askRequests.splice(0)
      const active = document.querySelector('.ssg-active-cell, [data-ssg-active]')
      const bottom = document.querySelector('.ssg-bottom-bar, .ssg-status-bar')
      return {
        focus: describe(ae),
        dom: body.innerHTML,
        log,
        asks,
        bottom: bottom ? bottom.textContent : null,
        url: location.href,
      }
    })
    let aria = ''
    try {
      aria = await page.locator('body').ariaSnapshot()
    } catch (e) {
      aria = 'ERR ' + e.message
    }
    const msgs = consoleMsgs.splice(0)
    fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify({ ...data, aria, console: msgs }, null, 1))
    return data
  }
  return { snap, consoleMsgs }
}

const cellSel = (rowKey, colKey) => `.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`

async function firstRowKey(page) {
  return page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')]
    rows.sort((a, b) => Number(a.getAttribute('data-row-index')) - Number(b.getAttribute('data-row-index')))
    return rows[0]?.getAttribute('data-row-key') ?? null
  })
}

async function clickCell(page, colKey, rowKey) {
  const key = rowKey ?? (await firstRowKey(page))
  await page.locator(cellSel(key, colKey)).first().click()
  return key
}

async function openFilter(page, colKey, rowKey) {
  await clickCell(page, colKey, rowKey)
  await page.keyboard.press('Alt+ArrowDown')
  await page.getByRole('menuitem', { name: 'フィルター…' }).click()
  await page.locator('.ssg-filter-popover').first().waitFor()
  await page.waitForTimeout(400)
  return page.locator('.ssg-filter-popover').first()
}

module.exports = { makeRecorder, cellSel, firstRowKey, clickCell, openFilter }
