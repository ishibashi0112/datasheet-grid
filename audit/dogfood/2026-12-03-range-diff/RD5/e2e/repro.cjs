const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const mk = async (c) => { const page = await browser.newPage({ deviceScaleFactor: 2 }); const logs = []; page.on('console', (m) => logs.push(m.text())); page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message)); await page.goto('http://localhost:5675/repro/?case=' + c); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(600); return { page, logs }; };
  // 1) showOriginal
  { const { page } = await mk('original');
    const r = await page.evaluate(() => { const cell = document.querySelector('.ssg-body-row[data-row-key="2"] [data-ssg-col-key="slot"]'); const w = (s) => Math.round(cell.querySelector(s).getBoundingClientRect().width); return { cellW: Math.round(cell.getBoundingClientRect().width), valueW: w('.ssg-cell-value'), origW: w('.ssg-diff-original'), value: cell.querySelector('.ssg-cell-value').textContent }; });
    console.log('original', r); await page.screenshot({ path: __dirname + '/../shots/repro-original.png', clip: { x: 0, y: 0, width: 420, height: 160 } }); await page.close(); }
  // 2) detached handle
  { const { page, logs } = await mk('handle');
    const r = await page.evaluate(async () => { const g = window.__r.grid; window.__r.setShown(false); await new Promise((r) => setTimeout(r, 50)); return { next: String(g.goToNextChange()), prev: String(g.goToPrevChange()), type: typeof g.goToNextChange() }; });
    console.log('detached', r, logs.filter((l) => l.includes('unmounted')).length ? '(warned)' : ''); await page.close(); }
  // 3) labels
  { const { page } = await mk('labels');
    const r = await page.evaluate(() => [...document.querySelectorAll('.ssg-range-decoration-label')].map((l) => { const b = l.getBoundingClientRect(); return `${l.textContent} ${Math.round(b.left)}-${Math.round(b.right)} y${Math.round(b.top)}`; }));
    console.log('labels', r); await page.screenshot({ path: __dirname + '/../shots/repro-labels.png', clip: { x: 0, y: 0, width: 420, height: 220 } }); await page.close(); }
  // 4) guide save while editing
  { const { page } = await mk('save');
    await page.evaluate(() => { window.__p = window.__r.save(); });
    await page.locator('.ssg-body-row[data-row-key="4"] [data-ssg-col-key="memo"]').click();
    await page.keyboard.type('during save'); await page.keyboard.press('Enter');
    await page.evaluate(() => window.__p);
    const r = await page.evaluate(() => ({ sent: JSON.stringify(window.__sent), row4: window.__r.rows()[3].memo, changes: window.__r.grid.getChanges().cellCount }));
    console.log('save race', r); await page.close(); }
  await browser.close();
})();
