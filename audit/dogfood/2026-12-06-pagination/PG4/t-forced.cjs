// forced-colors: active でページ送り・今のページ・骨組みの行・動く線が見えるか
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/20-forced-loading.png', scale: 'css' });
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.__pg4.main.current.setPage(2));
  await page.waitForTimeout(500);
  const nav = page.locator('.app > .grid-wrap .ssg-pager');
  await nav.screenshot({ path: 'shots/21-forced-pager.png' });
  const styles = await page.evaluate(() => {
    const out = {};
    document.querySelectorAll('.app > .grid-wrap .ssg-pager-button').forEach((b) => {
      const s = getComputedStyle(b);
      out[b.getAttribute('aria-label')] = `bg=${s.backgroundColor} color=${s.color} border=${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor} outline=${s.outlineStyle} fw=${s.fontWeight} td=${s.textDecorationLine}`;
    });
    return out;
  });
  console.log(JSON.stringify(styles, null, 1));
  // キーボードのフォーカス
  await nav.locator('.ssg-pager-button--page[aria-label="ページ 4"]').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await nav.screenshot({ path: 'shots/22-forced-pager-focus.png' });
  // 読み込み直し(行あり)
  await page.locator('.actions button', { hasText: '再読み込み' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'shots/23-forced-reloading.png', scale: 'css' });
  // 通常の色との比較(今のページの見た目)
  await page.emulateMedia({ forcedColors: 'none' });
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(800);
  await nav.screenshot({ path: 'shots/24-normal-pager.png' });
  await nav.locator('.ssg-pager-button--page[aria-label="ページ 4"]').focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await nav.screenshot({ path: 'shots/25-normal-pager-focus.png' });
  await browser.close();
})();
