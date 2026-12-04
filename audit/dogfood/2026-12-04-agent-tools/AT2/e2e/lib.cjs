const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, '..', 'shots');
async function open(url = 'http://localhost:5682/', opts = {}) {
  const browser = await chromium.launch({ args: ['--enable-features=WebMCP'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('.ssg-root');
  // wait first block
  await page.waitForFunction(() => document.querySelectorAll('[data-row-key]').length > 5, null, { timeout: 15000 }).catch(() => {});
  return { browser, context, page, logs };
}
// call a tool through the real WebMCP API (as the browser agent would)
async function call(page, name, input = {}) {
  return page.evaluate(async ({ name, input }) => {
    const mc = document.modelContext;
    const tools = await mc.getTools();
    const tool = tools.find((t) => t.name === name);
    if (!tool) return { __missing: name, available: tools.map((t) => t.name) };
    const raw = await mc.executeTool(tool, input);
    try { return JSON.parse(raw); } catch { return { __raw: raw }; }
  }, { name, input });
}
async function tools(page) {
  return page.evaluate(async () => {
    const t = await document.modelContext.getTools();
    return t.map((x) => ({ ...x }));
  });
}
async function shot(page, name) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p });
  return p;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = { open, call, tools, shot, sleep };
