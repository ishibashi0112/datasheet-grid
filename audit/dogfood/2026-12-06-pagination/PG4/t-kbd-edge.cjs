// 端のページへ ‹ › で移ったときのフォーカス
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';
const desc = () => {
  const el = document.activeElement;
  if (!el) return 'null';
  const label = el.getAttribute('aria-label') || '';
  return `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}${label ? ` [${label}]` : ''}${el.disabled ? ' DISABLED' : ''}`;
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const info = () => page.evaluate(() => JSON.stringify(window.__pg4.main.current.getPageInfo()));
  const active = () => page.evaluate(desc);
  const pager = page.locator('.app > .grid-wrap .ssg-pager');

  // 39 ページ目 → › を Enter
  await page.evaluate(() => window.__pg4.main.current.setPage(38));
  await page.waitForTimeout(200);
  await pager.locator('.ssg-pager-button--next').focus();
  console.log('before:', await info(), await active());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after › to last page:', await info(), 'focus =', await active());
  await page.keyboard.press('Tab');
  console.log('  next Tab ->', await active());
  await page.keyboard.press('Shift+Tab');
  console.log('  Shift+Tab ->', await active());

  // 2 ページ目 → ‹ を Space
  await page.evaluate(() => window.__pg4.main.current.setPage(1));
  await page.waitForTimeout(200);
  await pager.locator('.ssg-pager-button--prev').focus();
  console.log('before:', await info(), await active());
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  console.log('after ‹ to first page:', await info(), 'focus =', await active());
  await page.keyboard.press('Tab');
  console.log('  next Tab ->', await active());

  // マウスで押しても同じか(フォーカスの位置)
  await page.evaluate(() => window.__pg4.main.current.setPage(38));
  await page.waitForTimeout(200);
  await pager.locator('.ssg-pager-button--next').click();
  await page.waitForTimeout(300);
  console.log('mouse click › to last:', await info(), 'focus =', await active());

  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
