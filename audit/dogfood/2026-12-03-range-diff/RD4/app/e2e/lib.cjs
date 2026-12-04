// 共通の道具: ブラウザを開き、コンソールとページのエラーを集める
const { chromium } = require('playwright')
const path = require('path')

const BASE = process.env.BASE || 'http://127.0.0.1:5674/'
const SHOTS = path.join(__dirname, '..', '..', 'shots')

async function open(opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    locale: 'ja-JP',
    forcedColors: opts.forcedColors,
    colorScheme: opts.colorScheme,
    reducedMotion: opts.reducedMotion,
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.replace(/\/$/, '') })
  const page = await context.newPage()
  const logs = []
  page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text()}`))
  page.on('pageerror', (err) => logs.push(`[pageerror] ${err.message}`))
  await page.goto(BASE + (opts.query || ''))
  await page.waitForSelector('.ssg-root')
  await page.waitForTimeout(800)
  return { browser, context, page, logs }
}

async function shot(page, name, opts = {}) {
  const file = path.join(SHOTS, name + '.png')
  await page.screenshot({ path: file, ...opts })
  return file
}

// フォーカスのある要素を短く書く
async function focusInfo(page) {
  return page.evaluate(() => {
    const el = document.activeElement
    if (!el) return 'null'
    const desc = (e) =>
      `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.') : ''}${e.getAttribute('aria-label') ? `[aria-label="${e.getAttribute('aria-label')}"]` : ''}${e.textContent && e.tagName === 'BUTTON' ? `「${e.textContent.trim().slice(0, 20)}」` : ''}`
    return desc(el)
  })
}

// アクティブセルの情報(aria-activedescendant の先)
async function activeCell(page, rootSelector = '.app > .ssg-root, .app .ssg-root') {
  return page.evaluate((sel) => {
    const root = document.querySelector(sel)
    if (!root) return null
    const holder = root.querySelector('[aria-activedescendant]')
    const id = holder?.getAttribute('aria-activedescendant')
    const cell = id ? document.getElementById(id) : null
    if (!cell) return { id: id || null }
    const row = cell.closest('[role="row"]')
    return {
      id,
      text: cell.textContent?.slice(0, 40),
      rowKey: row?.getAttribute('data-row-key'),
      colKey: cell.getAttribute('data-col-key') || cell.getAttribute('data-column-key'),
      ariaRowIndex: row?.getAttribute('aria-rowindex'),
      ariaColIndex: cell.getAttribute('aria-colindex'),
      description: cell.getAttribute('aria-description'),
    }
  }, rootSelector)
}

module.exports = { open, shot, focusInfo, activeCell, BASE, SHOTS }
