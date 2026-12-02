// 公開版 1.9.0 で: 保存を待つ間に直したセル(送っていないセル)が、応答の行を重ねた applyRows(asSaved) で保存済みになるか / Ctrl+X
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const DIST = path.resolve(__dirname, '../../v190/dist');
(async () => {
  const browser = await chromium.launch();
  for (const apply of ['merge', 'none']) {
    const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
    await context.route('http://v190.test/**', (route) => {
      const u = new URL(route.request().url());
      const f = path.join(DIST, u.pathname === '/' ? 'index.html' : u.pathname);
      const ct = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html';
      route.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(f) });
    });
    const page = await context.newPage();
    const logs = []; page.on('pageerror', (e) => logs.push(e.message));
    await page.goto('http://v190.test/?delay=2000&apply=' + apply);
    await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300);
    const click = async (k, c) => { const b = await page.locator(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="${c}"]`).first().boundingBox(); await page.mouse.click(b.x + 20, b.y + 10); };
    const ch = () => page.evaluate(() => window.__min.grid().getChanges().rows.map((r) => r.rowKey + ':' + r.columnKeys.join(',')));
    await click('r1', 'qty'); await page.keyboard.type('100'); await page.keyboard.press('Enter');
    await page.evaluate(() => { window.__saving = window.__min.save(); });
    await click('r2', 'qty'); await page.keyboard.type('200'); await page.keyboard.press('Enter');
    console.log('[1.9.0 ' + apply + '] before response', JSON.stringify(await ch()));
    await page.evaluate(() => window.__saving); await page.waitForTimeout(200);
    console.log('[1.9.0 ' + apply + '] after response', JSON.stringify(await ch()), 'server r2.qty', await page.evaluate(() => window.__min.serverRows().find((r) => r.id === 'r2').qty));
    if (apply === 'none') {
      await click('r3', 'code'); await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
      await click('r5', 'code'); await page.keyboard.press('Control+v'); await page.waitForTimeout(200);
      console.log('[1.9.0] Ctrl+X → Ctrl+V: r3.code', await page.evaluate(() => window.__min.rows()[2].code), 'r5.code', await page.evaluate(() => window.__min.rows()[4].code));
      // 列見出しを押して列を選ぶ(集計の添え書き)
      const h = await page.locator('[role=columnheader][data-ssg-col-key="qty"] .ssg-header-label').boundingBox();
      await page.mouse.click(h.x + 5, h.y + 5); await page.waitForTimeout(300);
      console.log('[1.9.0] header click bar:', await page.evaluate(() => document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\s+/g, ' ')));
    }
    if (logs.length) console.log(logs);
    await context.close();
  }
  await browser.close();
})();
