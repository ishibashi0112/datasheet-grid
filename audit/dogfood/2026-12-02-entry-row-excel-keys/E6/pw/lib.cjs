// 点検スクリプトの共通部分
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

async function setup({ label, base = 'http://localhost:5646/', scale = 1, viewport = { width: 1400, height: 800 }, colorScheme = 'light', forcedColors } = {}) {
  const outDir = path.join(__dirname, '..', 'combo', label)
  fs.mkdirSync(outDir, { recursive: true })
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, colorScheme, ...(forcedColors ? { forcedColors } : {}) })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin })
  const page = await context.newPage()
  const consoleMsgs = []
  const checks = []
  let currentStep = ''
  page.on('console', (m) => {
    const text = m.text()
    if (/\[vite\]|React DevTools/.test(text)) return
    consoleMsgs.push(`${currentStep} [${m.type()}] ${text.replace(/\n/g, ' / ')}`)
  })
  page.on('pageerror', (e) => consoleMsgs.push(`${currentStep} [pageerror] ${e.message}`))
  const wait = (ms) => page.waitForTimeout(ms)
  const key = async (k, n = 1) => {
    for (let i = 0; i < n; i += 1) await page.keyboard.press(k)
    await wait(140)
  }
  const step = (name) => {
    currentStep = name
    process.stdout.write(`\n[${name}] `)
  }
  const check = (name, ok, detail) => {
    checks.push({ step: currentStep, name, ok: !!ok, detail })
    process.stdout.write(ok ? '.' : `\n   FAIL ${name}: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}\n`)
  }
  const go = async (hash, gridName) => {
    await page.goto(base + '#' + hash)
    await page.reload()
    await page.waitForFunction((gn) => !!window.__e6?.grids?.[gn], gridName)
    await wait(900)
    await page.evaluate(() => window.__e6.log.splice(0))
  }
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const scrollTo = async (gn, rowKey, colKey) => {
    await ev(
      ([gn, rk, ck]) => {
        const grid = window.__e6.grids[gn]
        const vi = grid.getViewRowIndex(rk)
        const ci = grid.getColIndex(ck)
        if (vi >= 0) grid.scrollToCell(vi, Math.max(ci, 0))
      },
      [gn, rowKey, colKey],
    )
    await wait(150)
  }
  const box = async (sel, timeout = 3000) => {
    const loc = page.locator(sel).first()
    await loc.waitFor({ state: 'attached', timeout })
    return loc.boundingBox()
  }
  const cellSel = (rowKey, colKey) => `.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`
  const newRowCellSel = (colKey) => `.ssg-body-row--new [data-ssg-col-key="${colKey}"]`
  const clickAt = async (b, { shift = false, dbl = false, button = 'left' } = {}) => {
    if (shift) await page.keyboard.down('Shift')
    if (dbl) await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2)
    else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button })
    if (shift) await page.keyboard.up('Shift')
    await wait(140)
  }
  const clickCell = async (gn, rowKey, colKey, opts) => {
    await scrollTo(gn, rowKey, colKey)
    await clickAt(await box(cellSel(rowKey, colKey)), opts)
  }
  const clickSel = async (sel, opts) => {
    await clickAt(await box(sel), opts)
  }
  const shot = async (name, opts = {}) => {
    await wait(opts.wait ?? 450)
    const file = path.join(outDir, `${name}.png`)
    if (opts.clip) await page.screenshot({ path: file, clip: opts.clip })
    else await page.screenshot({ path: file })
    return file
  }
  const logs = () => ev(() => window.__e6.log.splice(0).map((e) => ({ name: e.name, data: e.data })))
  const finish = async (extra = {}) => {
    const failed = checks.filter((c) => !c.ok)
    fs.writeFileSync(path.join(outDir, 'checks.json'), JSON.stringify({ checks, console: consoleMsgs, ...extra }, null, 1))
    console.log(`\n\n${checks.length - failed.length}/${checks.length} ok`)
    for (const f of failed) console.log(' FAIL', f.step, '|', f.name, '|', JSON.stringify(f.detail).slice(0, 600))
    console.log(`console ${consoleMsgs.length}`)
    for (const c of consoleMsgs) console.log('  ', c.slice(0, 500))
    await browser.close()
  }
  return { browser, context, page, wait, key, step, check, go, ev, scrollTo, box, cellSel, newRowCellSel, clickAt, clickCell, clickSel, shot, logs, finish, outDir, consoleMsgs, checks }
}

module.exports = { setup }
