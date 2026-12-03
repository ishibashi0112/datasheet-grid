// 共通の Playwright の準備
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

const SHOTS = path.join(__dirname, '..', 'shots')
fs.mkdirSync(SHOTS, { recursive: true })

async function open(opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: opts.viewport ?? { width: 1400, height: 900 },
    deviceScaleFactor: opts.dpr ?? 1,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    forcedColors: opts.forcedColors,
    colorScheme: opts.colorScheme,
    hasTouch: opts.hasTouch,
    isMobile: opts.isMobile,
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: opts.origin ?? 'http://localhost:5654' })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`))
  const url = opts.url ?? 'http://localhost:5654/'
  await page.goto(url)
  await page.waitForSelector('.ssg-root')
  await page.waitForTimeout(300)
  return { browser, context, page, logs }
}

async function shot(page, name, opts = {}) {
  const p = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: p, ...opts })
  return p
}

// アクティブセルを (行のキー, 列のキー) へ。キーボードの前にハンドルで合わせる(マウスを使わないテストは別)。
async function selectCell(page, rowId, colKey, gridVar = '__grid') {
  await page.evaluate(
    ({ rowId, colKey, gridVar }) => {
      const g = window[gridVar].current
      const r = g.getViewRowIndex(rowId)
      const c = g.getColIndex(colKey)
      g.scrollToCell(r, c)
      g.selectCell(r, c)
      g.focus()
    },
    { rowId, colKey, gridVar },
  )
  await page.waitForTimeout(120)
}

async function rowById(page, id) {
  return page.evaluate((id) => window.__rows().find((r) => r.id === id), id)
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const ae = document.activeElement
    const desc = (el) =>
      el
        ? `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : ''} role=${el.getAttribute('role')} aria-label=${el.getAttribute('aria-label')}`
        : null
    return desc(ae)
  })
}

module.exports = { open, shot, selectCell, rowById, activeInfo, SHOTS }