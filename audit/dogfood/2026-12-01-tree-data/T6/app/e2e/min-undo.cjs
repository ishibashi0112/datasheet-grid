// 最小再現: activeCellFollows='row' で、行が動く変更を元に戻したときのアクティブセル
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5636';
(async () => {
  const browser = await chromium.launch();
  for (const mode of ['tree', 'flat']) for (const follows of ['position', 'row']) {
    const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
    const page = await context.newPage();
    const logs = [];
    page.on('console', (m) => m.type() !== 'debug' && !m.text().includes('DevTools') && logs.push(m.text()));
    await page.goto(`${BASE}/min.html?mode=${mode}&follows=${follows}`);
    await page.waitForSelector('.ssg-body-row');
    await page.waitForTimeout(300);
    const target = mode === 'tree' ? 'r3' : 'r1';
    const col = mode === 'tree' ? 'parentId' : 'score';
    const val = mode === 'tree' ? 'r2' : '999';
    const keyAt = (i) => page.evaluate((i) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${i}"]`)?.getAttribute('data-row-key'), i);
    const acKey = async () => { const ac = await page.evaluate(() => window.__grid.getActiveCell()); return ac ? `${ac.row}:${await keyAt(ac.row)}` : 'null'; };
    const box = await page.locator(`.ssg-body-row[data-row-key="${target}"] [data-ssg-col-key="${col}"]`).boundingBox();
    await page.mouse.click(box.x + 30, box.y + box.height / 2);
    const before = await acKey();
    await page.evaluate((v) => navigator.clipboard.writeText(v), val);
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(300);
    const afterPaste = await acKey();
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
    const afterUndo = await acKey();
    await page.keyboard.press('Control+Shift+z');
    await page.waitForTimeout(300);
    const afterRedo = await acKey();
    console.log(`${mode}/${follows}: 貼る前 ${before} → 貼った後 ${afterPaste} → 元に戻す ${afterUndo} → やり直す ${afterRedo}  ${logs.join(' ')}`);
    await context.close();
  }
  await browser.close();
})();
