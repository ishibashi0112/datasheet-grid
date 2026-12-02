const { chromium } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 900, height: 600 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await ctx.newPage();
  const logs = []; page.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) logs.push(m.type() + ' ' + m.text()); });
  await page.goto(url);
  await page.waitForSelector('.ssg-body-row');
  // select の空のセル(行 2)で "x" → Tab
  await page.locator('.ssg-body-row[aria-rowindex="3"] .ssg-body-cell').nth(1).click();
  await page.keyboard.type('x');
  const hl = await page.evaluate(() => document.querySelector('[role=option][aria-selected=true]')?.textContent ?? null);
  await page.keyboard.press('Tab');
  console.log(url, 'select null + "x" + Tab -> highlighted', hl, 'value', await page.evaluate(() => window.__rows[1].employee));
  // ime の読み上げ
  const cdp = await ctx.newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const f = nodes.filter((n) => n.properties?.some((p) => p.name === 'focused' && p.value.value)).map((n) => `${n.role?.value}:${n.name?.value}`);
  console.log('focused AX', f.join(' | '));
  // コピー範囲(固定列をまたぐ)
  await page.locator('.ssg-body-row[aria-rowindex="5"] .ssg-body-cell').nth(0).click();
  await page.keyboard.press('Shift+ArrowRight'); await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+c');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  console.log('copy overlays', await page.evaluate(() => document.querySelectorAll('.ssg-copy-range-overlay').length));
  await page.screenshot({ path: __dirname + '/../shots/25-copyrange-' + (process.env.TAG === 'v190' ? 'v190' : 'cand') + '.png', clip: { x: 0, y: 100, width: 600, height: 200 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
