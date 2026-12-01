const { chromium } = require('playwright');
const B = 'http://127.0.0.1:5621/min/';
(async () => {
  const browser = await chromium.launch();
  const run = async (file, fn) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 500 } });
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
    await page.goto(B + file); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300);
    const cell = async (rk, ck) => { const b = await page.locator(`[data-row-key="${rk}"] .ssg-body-cell[data-ssg-col-key="${ck}"]`).first().boundingBox(); return b; };
    const type = async (rk, ck, text) => { const b = await cell(rk, ck); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(80); };
    await fn(page, type);
    console.log(`--- ${file} logs:`); console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
    await page.close();
  };
  const state = (page) => page.evaluate(() => ({ rows: window.__min.rows ? window.__min.rows() : null, server: window.__min.server ? window.__min.server() : null, changes: window.__min.ref.current.getChanges().rows.map((r) => [r.rowKey, r.columnKeys]) }));
  for (const mode of ['replace', 'keys']) {
    await run('save.html?mode=' + mode, async (page, type) => {
      await type('a', 'qty', '10'); await type('b', 'qty', '20');
      await page.click('#save'); await page.waitForTimeout(150);
      await type('a', 'qty', '11'); // 送った後に同じセルを打ち直す
      await page.waitForTimeout(1300);
      const s = await state(page);
      console.log(`mode=${mode}: a.qty client=${s.rows.find((r) => r.id === 'a').qty} server=${s.server.a.qty} unsaved=${JSON.stringify(s.changes)}`);
    });
  }
  await run('remount.html', async (page, type) => {
    await type('a', 'qty', '10');
    const before = await page.evaluate(() => [window.__min.ref.current.getChanges().rowCount, document.querySelector('#unsaved').textContent]);
    await page.click('#toggle'); await page.waitForTimeout(100); await page.click('#toggle'); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300);
    const after = await page.evaluate(() => [window.__min.ref.current.getChanges().rowCount, document.querySelector('#unsaved').textContent, window.__min.rows().find((r) => r.id === 'a').qty, document.querySelectorAll('.ssg-body-cell--unsaved').length]);
    console.log('remount: before [getChanges rowCount, app label]', before, 'after [rowCount, app label, a.qty, marks]', after);
  });
  await run('nokey.html', async (page) => {
    await page.evaluate(() => { const b = window.__min.b.current; b.getChanges(); b.getChanges(); b.markChangesSaved(); b.revertChanges(); });
    await page.waitForTimeout(200);
  });
  await browser.close();
})();
