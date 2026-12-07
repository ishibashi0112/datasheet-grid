const { open, rightClick, menuItems, click, clickMenu } = require('./common.cjs');
const G = '[aria-label="発注先"]';
(async () => {
  const { browser, page, consoleMsgs } = await open();
  const openModal = async () => { await page.getByRole('button', { name: '発注先', exact: true }).click(); await page.waitForSelector(`${G} [data-row-key="sup-1"]`, { timeout: 5000 }); await page.waitForTimeout(700); };
  const modal = async () => { await page.waitForTimeout(1000); return page.evaluate(() => !!document.querySelector('.mantine-Modal-content')); };
  const trace = () => page.evaluate(() => { window.__esc = []; window.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.__esc.push({ target: e.target.className || e.target.tagName, stop: e.target.getAttribute?.('data-mantine-stop-propagation'), dp: e.defaultPrevented }); }, { once: false }); });
  await trace();
  await openModal();
  // 1. 右クリックで開いたメニューの Esc
  await rightClick(page, 'sup-2', 'contact', G);
  console.log('focus', await page.evaluate(() => document.activeElement?.className + ' stop=' + document.activeElement?.getAttribute('data-mantine-stop-propagation')));
  await page.keyboard.press('Escape');
  console.log('1 右クリックのメニューで Esc → モーダル', await modal(), JSON.stringify(await page.evaluate(() => window.__esc)));
  // 2. ↓ で項目に移ってから Esc
  await openModal();
  await rightClick(page, 'sup-2', 'contact', G);
  await page.keyboard.press('ArrowDown');
  console.log('focus', await page.evaluate(() => document.activeElement?.textContent + ' stop=' + document.activeElement?.getAttribute('data-mantine-stop-propagation')));
  await page.keyboard.press('Escape');
  console.log('2 項目にフォーカスして Esc → モーダル', await modal());
  // 3. Shift+F10 のメニューの Esc
  await openModal();
  await click(page, 'sup-1', 'name', {}, G);
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  console.log('3 Shift+F10 のメニューで Esc → モーダル', await modal());
  // 4. メモの画面の Esc
  await openModal();
  await click(page, 'sup-1', 'name', {}, G);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  console.log('focus', await page.evaluate(() => document.activeElement?.className + ' stop=' + document.activeElement?.getAttribute('data-mantine-stop-propagation')));
  await page.keyboard.press('Escape');
  console.log('4 メモの画面で Esc → モーダル', await modal(), 'メモ画面', await page.evaluate(() => !!document.querySelector('.ssg-note-editor')));
  // 5. セル編集の Esc(比べる)
  await openModal();
  await click(page, 'sup-1', 'name', {}, G);
  await page.keyboard.press('F2');
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  console.log('5 セル編集で Esc → モーダル', await modal());
  // 6. 列メニュー(⋮)の Esc
  await openModal();
  const hb = await page.locator(`${G} [role="columnheader"]`).filter({ hasText: '担当者' }).first().boundingBox();
  await page.mouse.move(hb.x + 20, hb.y + hb.height / 2);
  await page.waitForTimeout(200);
  const btn = await page.locator(`${G} [role="columnheader"]`).filter({ hasText: '担当者' }).locator('button').first().boundingBox();
  await page.mouse.click(btn.x + btn.width / 2, btn.y + btn.height / 2);
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  console.log('6 列メニューで Esc → モーダル', await modal());
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
