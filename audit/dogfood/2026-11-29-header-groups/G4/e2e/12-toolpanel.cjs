const { open, BASE } = require('./lib.cjs');
const headers = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-header-row .ssg-header-cell[data-ssg-col-key]')].map((e) => e.getAttribute('data-ssg-col-key')).join(','));
(async () => {
  const tag = process.argv[2] || 'prod';
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1500);
  // 列メニュー → 列の表示
  const h = await page.locator('.ssg-header-row [data-ssg-col-key="email"]').boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height - 8);
  const mb = await page.locator('.ssg-header-row [data-ssg-col-key="email"] .ssg-icon-btn').boundingBox();
  await page.mouse.click(mb.x + mb.width / 2, mb.y + mb.height / 2);
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: '列の表示' }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `shots/12-${tag}-toolpanel.png` });
  const panel = page.locator('[role=dialog]').first();
  console.log('groups in panel:', await page.evaluate(() => [...document.querySelectorAll('[role=dialog] [role=group]')].map((g) => g.getAttribute('aria-label') + ':' + (g.querySelector('[aria-pressed]')?.getAttribute('aria-pressed')))));
  // 勤怠 > 今月 のグループのチェックを押す
  const grpBtn = page.locator('[role=dialog] [role=group][aria-label="今月"] [aria-pressed]').first();
  console.log('今月 button:', await grpBtn.evaluate((e) => e.outerHTML.slice(0, 300)));
  await grpBtn.click();
  await page.waitForTimeout(400);
  console.log('after toggle 今月:', await headers(page));
  console.log('groups state:', await page.evaluate(() => [...document.querySelectorAll('[role=dialog] [role=group]')].map((g) => g.getAttribute('aria-label') + ':' + (g.querySelector('[aria-pressed]')?.getAttribute('aria-pressed')))));
  await page.screenshot({ path: `shots/12-${tag}-toolpanel-hidden.png` });
  // 段の見出しの様子(今月が全部隠れたとき)
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `shots/12-${tag}-cur-hidden-header.png`, clip: { x: 0, y: 110, width: 1400, height: 250 } });
  console.log('group cells now:', await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].map((e) => e.getAttribute('data-ssg-col-group') + ':' + e.getAttribute('aria-colspan')).join(' ')));
  // パネルを開き直して検索「連絡」
  await page.mouse.move(h.x + h.width / 2, h.y + h.height - 8);
  await page.mouse.click(mb.x + mb.width / 2, mb.y + mb.height / 2);
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: '列の表示' }).click();
  await page.waitForTimeout(600);
  const search = page.locator('[role=dialog] input[type=search], [role=dialog] input[type=text]').first();
  await search.fill('連絡');
  await page.waitForTimeout(400);
  console.log('search 連絡 rows:', await page.evaluate(() => document.querySelector('[role=dialog]').innerText.split('\n').filter(Boolean).slice(0, 30).join(' / ')));
  await page.screenshot({ path: `shots/12-${tag}-toolpanel-search.png` });
  console.log(logs.join('\n'));
  await browser.close();
})();
