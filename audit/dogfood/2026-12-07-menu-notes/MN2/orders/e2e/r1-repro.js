// Minimal repros on /repro (full SpreadsheetGrid)
const { chromium } = require('playwright');
const L = require('./lib');
(async () => {
  // R1: paste notice -> Ctrl+V pastes into the previously active cell, not the right-clicked one
  for (const mode of ['denied', 'unavailable']) {
    const b = await chromium.launch();
    const ctx = await b.newContext({ viewport: { width: 800, height: 500 } });
    await ctx.grantPermissions(['clipboard-write'], { origin: L.BASE });
    if (mode === 'unavailable') await ctx.addInitScript(() => { Object.defineProperty(Clipboard.prototype, 'readText', { value: undefined }); });
    const page = await ctx.newPage();
    await page.goto(L.BASE + '/repro'); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300);
    await L.clickCell(page, 'r1', 'name');
    await page.evaluate(() => navigator.clipboard.writeText('PASTED'));
    await L.clickCell(page, 'r4', 'memo', { button: 'right' });
    await page.waitForTimeout(200);
    const item = (await L.menuItems(page)).find((i) => /Paste|貼り付け/.test(i));
    if (!item.startsWith('(x)')) await L.clickMenuItem(page, '貼り付け'); else await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const notice = await page.evaluate(() => document.querySelector('.ssg-grid-notice')?.textContent ?? null);
    await page.screenshot({ path: `${L.SHOTS}/r1-${mode}.png` });
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(300);
    const rows = await page.evaluate(() => window.__repro.rows);
    console.log(`R1 ${mode}: item=${item} notice=${JSON.stringify(notice)} -> r1.name=${JSON.stringify(rows[0].name)} r4.memo=${JSON.stringify(rows[3].memo)}`);
    await b.close();
  }
  // R2: Shift+F2 then typing at once
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  await page.goto(L.BASE + '/repro'); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300);
  let corrupted = 0, lost = 0;
  for (let i = 0; i < 10; i++) {
    const rk = `r${(i % 5) + 1}`;
    await L.clickCell(page, rk, 'memo');
    await page.keyboard.press('Shift+F2');
    await page.keyboard.type('hello');
    await page.waitForTimeout(250);
    const v = await page.evaluate(() => document.querySelector('.ssg-note-editor-input')?.value ?? null);
    if (v !== 'hello') lost++;
    await page.keyboard.press('Escape'); await page.waitForTimeout(250);
    const rows = await page.evaluate(() => window.__repro.rows);
    const memo = rows.find((r) => r.id === rk).memo;
    if (!/^memo [A-E]$/.test(memo)) { corrupted++; console.log(`  R2 try ${i}: ${rk}.memo became ${JSON.stringify(memo)}, note editor had ${JSON.stringify(v)}`); }
  }
  console.log(`R2: 10 tries, note lost chars ${lost}, cell overwritten ${corrupted}`);
  await b.close();
})();
