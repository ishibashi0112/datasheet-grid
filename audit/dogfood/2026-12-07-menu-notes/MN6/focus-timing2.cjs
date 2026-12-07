// 列メニューのフィルター…(1.17.0 からある)とメニューの「メモを追加」で、開いた直後に打った文字の行き先。
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5786/';
const app = process.argv[3] || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  await page.goto(base + '?motion=off' + app, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await sleep(500);
  const click = async (row, col) => { const b = await page.locator(`.grid-area [data-row-key="${row}"] [data-ssg-col-key="${col}"]`).first().boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await sleep(150); };
  const out = [];
  // A: Alt+↓ → Enter(フィルター…)→ すぐ打つ
  for (const row of [3, 4]) {
    await click(row, 'applicant');
    await page.keyboard.press('Alt+ArrowDown');
    await sleep(100);
    await page.keyboard.press('Enter');
    await page.keyboard.press('q');
    await sleep(500);
    out.push({ case: 'filter-popover', row, active: await page.evaluate(() => `${document.activeElement?.tagName}|${document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.getAttribute('placeholder')}|${document.activeElement?.value ?? ''}`), cell: await page.evaluate((row) => window.__app.rows().find((r) => r.id === row).applicant, row) });
    await page.keyboard.press('Escape'); await sleep(100); await page.keyboard.press('Escape'); await sleep(100);
  }
  // B: Shift+F10 → メモを追加 まで ↓ → Enter → すぐ打つ(標準のアプリだけ)
  if (app.includes('standard')) {
    for (const row of [5, 6]) {
      await click(row, 'applicant');
      await page.keyboard.press('Shift+F10');
      await sleep(150);
      const idx = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]:not([disabled])')].findIndex((b) => b.textContent.includes('メモを追加')));
      for (let i = 0; i < idx; i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await page.keyboard.press('q');
      await sleep(500);
      out.push({ case: 'menu-note', row, active: await page.evaluate(() => `${document.activeElement?.tagName}|${document.activeElement?.getAttribute('aria-label')}|${document.activeElement?.value ?? ''}`), cell: await page.evaluate((row) => window.__app.rows().find((r) => r.id === row).applicant, row) });
      await page.keyboard.press('Escape'); await sleep(100); await page.keyboard.press('Escape'); await sleep(100);
    }
  }
  for (const o of out) console.log(JSON.stringify(o));
  await browser.close();
})();
