// 最小の再現: 結合のセルの「このセルの変更を取り消す」/ 置換の数 / 1 つの結合のコピー
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5764' });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  const rows = () => page.evaluate(() => window.__min.rows().map((r) => `${r.id}:${r.dept}`).join(' '));
  const box = (key) => page.evaluate((key) => { const el = document.querySelector(`[data-row-key="${key}"] [data-ssg-col-key="dept"]`); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, rs: el.getAttribute('aria-rowspan') }; }, key);
  // --- revert ---
  await page.goto('http://localhost:5764/min.html?s=revert');
  await page.waitForTimeout(800);
  let b = await box('1');
  console.log('merge', b);
  await page.mouse.dblclick(b.x + 20, b.y + 10);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('総務');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after edit', await rows(), 'calls', JSON.stringify(await page.evaluate(() => window.__min.calls)));
  // 結合を押して選んでから、右クリック
  b = await box('1');
  await page.mouse.click(b.x + 20, b.y + b.h / 2);
  await page.mouse.click(b.x + 20, b.y + b.h / 2, { button: 'right' });
  await page.waitForTimeout(400);
  console.log('menu', await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent.trim())));
  await page.getByRole('menuitem', { name: 'このセルの変更を取り消す' }).click();
  await page.waitForTimeout(300);
  console.log('after "このセルの変更を取り消す"', await rows(), 'merge now', await box('1'), 'changes', await page.evaluate(() => window.__min.grid().getChanges().rowCount));
  await page.screenshot({ path: __dirname + '/shots/m01_revert.png' });
  // 選択範囲の項目
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('after undo', await rows());
  b = await box('1');
  await page.mouse.click(b.x + 20, b.y + b.h / 2);
  await page.mouse.click(b.x + 20, b.y + b.h - 5, { button: 'right' });
  await page.waitForTimeout(400);
  console.log('menu (2)', await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent.trim())));
  await page.keyboard.press('Escape');
  // --- 1 つの結合のコピー(copyHeaders)と下部バー ---
  await page.mouse.click(b.x + 20, b.y + b.h / 2);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  console.log('copy one merged cell', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  console.log('bar', await page.evaluate(() => document.querySelector('.ssg-root')?.innerText.split('\n').filter((l) => /セル|範囲|個数/.test(l)).join(' | ')));
  // --- replace ---
  await page.goto('http://localhost:5764/min.html?s=replace');
  await page.waitForTimeout(800);
  b = await box('4');
  await page.mouse.click(b.x + 20, b.y + 10);
  await page.keyboard.press('Control+h');
  await page.keyboard.type('営業');
  await page.waitForTimeout(600);
  await page.getByLabel('置換後の文字').fill('営業部');
  console.log('find bar', await page.evaluate(() => document.querySelector('.ssg-find-bar').innerText.split('\n')[0]));
  await page.getByRole('button', { name: 'すべて置換' }).click();
  await page.waitForTimeout(600);
  console.log('after replace all', await page.evaluate(() => document.querySelector('.ssg-find-bar').innerText.split('\n').filter((l) => l.includes('置換しました'))), await rows());
  const res = await page.evaluate(async () => { const g = window.__min.grid(); g.undo(); await new Promise((r) => setTimeout(r, 300)); g.openFind({ query: '営業', replace: true }); await new Promise((r) => setTimeout(r, 500)); return g.replaceAll('営業部'); });
  console.log('handle replaceAll', res);
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
