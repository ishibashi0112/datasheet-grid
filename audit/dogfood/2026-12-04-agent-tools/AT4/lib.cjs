const { chromium } = require("playwright");
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE || 'http://localhost:5684/';
async function open({ colorScheme = 'light', webmcp = true, width = 1500, height = 900, query = '' } = {}) {
  const browser = await chromium.launch({ args: webmcp ? ['--enable-features=WebMCP'] : [] });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, colorScheme });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', (e) => logs.push({ type: 'pageerror', text: String(e && e.stack || e) }));
  await page.goto(BASE + query);
  await page.waitForSelector('#assistant');
  return { browser, context, page, logs };
}
function save(name, data) {
  fs.writeFileSync(path.join(__dirname, 'out', (process.env.TAG || '') + name), typeof data === 'string' ? data : JSON.stringify(data, null, 1));
}
module.exports = { open, save, BASE };
