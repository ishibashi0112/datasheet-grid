const { chromium } = require('playwright');
const path = require('path');
const query = process.argv[2];
const label = process.argv[3];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.addInitScript({ path: path.join(__dirname, 'perf-init.js') });
  await page.goto('http://localhost:5632/' + query);
  await page.waitForSelector('.ssg-body-row[data-pane="center"]');
  await page.waitForTimeout(1500);
  if (!query.includes('flat=1')) { await page.click('[data-testid=expand-all]'); await page.waitForTimeout(800); }
  // 5 行目あたりのファイルの名前のセル
  const b = await page.evaluate(() => { const rows = new Map(window.__t2.rows().map((r) => [r.id, r])); const el = [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].find((e) => rows.get(e.dataset.rowKey).kind === 'file'); const c = el.querySelector('[data-ssg-col-key="name"]').getBoundingClientRect(); return { x: c.x + c.width - 40, y: c.y + c.height / 2 }; });
  await page.mouse.click(b.x, b.y);
  await page.waitForTimeout(300);
  const commits = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('F2');
    await page.waitForTimeout(150);
    await page.keyboard.press('End');
    await page.keyboard.type('x');
    await page.waitForTimeout(100);
    const t0 = await page.evaluate(() => window.__mark());
    await page.keyboard.press('Enter');
    const r = await page.evaluate((t) => window.__settle(t, 300), t0);
    commits.push(r.eventMax);
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(200);
  }
  // Delete で所有者を消す(1 セル)
  const dels = [];
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(150);
    const t0 = await page.evaluate(() => window.__mark());
    await page.keyboard.press('Delete');
    const r = await page.evaluate((t) => window.__settle(t, 300), t0);
    dels.push(r.eventMax);
  }
  console.log(JSON.stringify({ label, renameCommitEvent: commits, deleteEvent: dels }));
  await browser.close();
})();
