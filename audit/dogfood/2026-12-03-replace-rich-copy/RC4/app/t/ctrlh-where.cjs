// Ctrl+H をどこで受けるか(editor の中 / グローバルフィルター / ツールバー)
const { open, activeInfo } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ query: '/?fail=0' });
  await page.evaluate(() => { window.__kd = []; window.addEventListener('keydown', (e) => { if (e.key === 'h' && e.ctrlKey) setTimeout(() => window.__kd.push(`${e.target.getAttribute('aria-label') || e.target.tagName} prevented=${e.defaultPrevented}`)); }, true); });
  const bar = () => page.evaluate(() => !!document.querySelector('main .ssg-find-bar'));
  // エディタの中
  await page.locator('.ssg-body-cell').first().click(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('F2');
  await page.waitForTimeout(200);
  console.log('editor:', (await activeInfo(page)).label);
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('エディタで Ctrl+H → bar', await bar(), 'focus', (await activeInfo(page)).label);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  // グローバルフィルター
  await page.locator('.ssg-bar-input').first().click();
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('グローバルフィルターで Ctrl+H → bar', await bar());
  // ツールバーのボタン
  await page.getByRole('button', { name: '検索', exact: true }).focus();
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  console.log('ページのボタンで Ctrl+H → bar', await bar());
  console.log(await page.evaluate(() => window.__kd));
  await browser.close();
})();
