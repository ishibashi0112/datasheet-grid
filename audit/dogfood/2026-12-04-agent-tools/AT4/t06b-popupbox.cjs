const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--enable-features=WebMCP'] });
  const page = await (await browser.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 })).newPage();
  const logs = []; page.on('console', (m) => logs.push(m.type() + ' ' + m.text().slice(0, 200))); page.on('pageerror', (e) => logs.push('pageerror ' + e));
  await page.goto('http://localhost:5684/?agentMark=hidden&popup=box');
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  const header = page.locator('[data-slot="dialog-content"] [role="columnheader"][data-ssg-col-key="region"]');
  await header.hover();
  await header.locator('button[aria-haspopup="menu"]').click();
  await page.waitForTimeout(300);
  const snap = await page.evaluate(() => window.agent.snapshot());
  const info = await page.evaluate(() => { const m = document.querySelector('[role="menu"]'); const r = m?.getBoundingClientRect(); const hit = r && document.elementFromPoint(r.left + 20, r.top + 20); return { inBox: !!m?.closest('.grid-box'), hitInside: !!hit && m.contains(hit), rect: r && [r.left, r.top, r.width, r.height] }; });
  console.log('menu in box', JSON.stringify(info), 'snapshot has menu text:', JSON.stringify(snap).includes('フィルター…'));
  await page.screenshot({ path: __dirname + '/shots/06b-popupbox.png' });
  console.log(logs.filter((l) => !l.startsWith('debug')).join('\n').slice(0, 600));
  await browser.close();
})();
