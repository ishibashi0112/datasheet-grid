// Ctrl+F の検索と削除の行・キーボードで ▲ ▼
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
  const q = await page.evaluate(() => window.__app.baseline().find((r) => r.id === 'S-00282').staff);
  const curCount = await page.evaluate((q) => window.__app.rawRows().filter((r) => Object.values(r).some((v) => String(v).includes(q))).length, q);
  await page.locator('.ssg-body-cell[data-ssg-col-key="staff"]').first().click();
  await page.keyboard.press('Control+f');
  await page.keyboard.type(q);
  await page.waitForTimeout(800);
  const findText = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent);
  console.log(`find "${q}": bar="${findText}" rows in current with it=${curCount}`);
  // Enter で回る: 削除の行に止まるか
  const visits = [];
  for (let i = 0; i < curCount + 2; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(150); visits.push(await page.evaluate(() => document.querySelector('.ssg-body-cell[id$=active-cell]')?.closest('[data-row-key]')?.getAttribute('data-row-key'))); }
  console.log('find visits', visits.join(' '));
  const marksInRemoved = await page.evaluate(() => document.querySelectorAll('.ssg-body-row--removed .ssg-find-mark').length);
  console.log('find marks inside removed rows (visible):', marksInRemoved);
  await page.keyboard.press('Escape');
  // キーボードだけで ▲ ▼
  await page.locator('.ssg-body-cell[data-ssg-col-key="staff"]').first().click();
  const order = [];
  for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); const f = await page.evaluate(() => { const e = document.activeElement; return (e.getAttribute('aria-label') || e.className || e.tagName).slice(0, 40); }); order.push(f); if (f.includes('次の変更')) break; }
  console.log('tab order from grid', order.join(' > '));
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ focus: document.activeElement?.getAttribute('aria-label') || document.activeElement?.className, active: document.querySelector('.ssg-body-cell[id$=active-cell]')?.closest('[data-row-key]')?.getAttribute('data-row-key') }));
  console.log('after Enter on ▼', after);
  await page.keyboard.press('Space'); await page.waitForTimeout(300);
  console.log('after Space on ▼', await page.evaluate(() => document.querySelector('.ssg-body-cell[id$=active-cell]')?.closest('[data-row-key]')?.getAttribute('data-row-key')));
  console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence|in <App>|at http|HUGE_FAN_IN/.test(l)).join('\n').slice(0, 2500));
  await browser.close();
})();
