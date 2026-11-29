const { chromium } = require('/opt/node-tools/node_modules/playwright')
const path = require('path'); const fs = require('fs')
async function openCmp(which) {
  const dist = path.join(__dirname, which, 'dist')
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://cmp.test' })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`)); page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.route('http://cmp.test/**', (route) => {
    const u = new URL(route.request().url()); let p = u.pathname === '/' ? '/index.html' : u.pathname
    const f = path.join(dist, p)
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' })
    const ct = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html'
    route.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(f) })
  })
  await page.goto('http://cmp.test/')
  await page.waitForSelector('.ssg-header-cell[data-ssg-col-key]')
  await page.waitForTimeout(400)
  return { browser, page, logs }
}
module.exports = { openCmp }
