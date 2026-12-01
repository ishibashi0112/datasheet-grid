// Playwright の共通の部品(起動・コンソールの収集・セルの位置)
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')

const SHOTS = path.join(__dirname, '..', '..', 'shots')
fs.mkdirSync(SHOTS, { recursive: true })

// ポートを使わずに dist をページの通信の横取りで配る(比較用)
async function serveDist(context, origin, distDir) {
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.json': 'application/json' }
  await context.route(`${origin}/**`, (route) => {
    let p = new URL(route.request().url()).pathname
    if (p === '/' || p === '') p = '/index.html'
    const file = path.join(distDir, p)
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'nf' })
    route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' } })
  })
}

async function open(url, opts = {}) {
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: opts.viewport ?? { width: 1400, height: 820 },
    deviceScaleFactor: 1,
    ...(opts.context ?? {}),
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin }).catch(() => {})
  if (opts.dist) await serveDist(context, new URL(url).origin, opts.dist)
  const page = await context.newPage()
  const logs = []
  page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text()}`))
  page.on('pageerror', (err) => logs.push(`[pageerror] ${err.message}\n${err.stack ?? ''}`))
  await page.goto(url)
  await page.waitForSelector('.ssg-body-cell')
  await page.waitForTimeout(300)
  return { browser, context, page, logs }
}

// 表示の位置(行・列のキー)のセルの中心を押す
async function cellBox(page, rowKey, colKey) {
  await page.evaluate(([rk, ck]) => {
    const g = window.__app.grid()
    const r = g.getViewRowIndex(Number(rk))
    const c = g.getColIndex(ck)
    if (r >= 0 && c >= 0) g.scrollToCell(r, c)
  }, [rowKey, colKey])
  await page.waitForTimeout(60)
  const loc = page.locator(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first()
  await loc.scrollIntoViewIfNeeded().catch(() => {})
  return loc.boundingBox()
}

async function clickCell(page, rowKey, colKey, opts = {}) {
  const box = await cellBox(page, rowKey, colKey)
  if (!box) throw new Error(`cell not found ${rowKey} ${colKey}`)
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  if (opts.double) await page.mouse.dblclick(x, y)
  else await page.mouse.click(x, y)
  await page.waitForTimeout(opts.wait ?? 80)
}

async function shot(page, name) {
  const file = path.join(SHOTS, `${name}.png`)
  await page.screenshot({ path: file })
  return file
}

// 一覧の状態を読む
async function listState(page) {
  return page.evaluate(() => {
    const input = document.querySelector('[role="combobox"]')
    const listbox = document.querySelector('[role="listbox"]')
    const options = [...document.querySelectorAll('[role="option"]')].map((o) => ({
      id: o.id,
      text: o.textContent,
      selected: o.getAttribute('aria-selected'),
      setsize: o.getAttribute('aria-setsize'),
      posinset: o.getAttribute('aria-posinset'),
    }))
    const status = [...document.querySelectorAll('[role="status"], [role="alert"]')].map((s) => `${s.getAttribute('role')}:${s.textContent}`)
    return {
      inputValue: input ? input.value : null,
      expanded: input?.getAttribute('aria-expanded') ?? null,
      activedescendant: input?.getAttribute('aria-activedescendant') ?? null,
      activeText: input?.getAttribute('aria-activedescendant')
        ? document.getElementById(input.getAttribute('aria-activedescendant'))?.textContent ?? '(missing)'
        : null,
      listbox: !!listbox,
      count: options.length,
      first: options.slice(0, 5).map((o) => o.text),
      status,
      activeElement: document.activeElement ? `${document.activeElement.tagName}.${document.activeElement.className}` : null,
    }
  })
}

async function rowData(page, index) {
  return page.evaluate((i) => JSON.parse(JSON.stringify(window.__app.getRows()[i])), index)
}

const REACT_DEV = { url: 'https://react-cmp.test/', dist: path.join(__dirname, '..', '..', 'react-cmp', 'dist-dev') }
const REACT_PROD = { url: 'https://react-cmp.test/', dist: path.join(__dirname, '..', '..', 'react-cmp', 'dist') }
module.exports = { REACT_DEV, REACT_PROD, open, cellBox, clickCell, shot, listState, rowData, SHOTS }
module.exports.SOLID160 = { url: 'https://app160.test/', dist: require('path').join(__dirname, '..', '..', 'app160', 'dist') }
