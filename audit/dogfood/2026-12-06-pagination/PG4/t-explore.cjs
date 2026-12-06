// 最初の様子を見る: 骨組みの行・ページ送りの DOM・コンソール
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/01-loading.png' });
  const loadingInfo = await page.evaluate(() => {
    const root = document.querySelector('.ssg-root');
    const grid = document.querySelector('[role="grid"]');
    return {
      rootClass: root?.className,
      ariaBusy: grid?.getAttribute('aria-busy'),
      rowcount: grid?.getAttribute('aria-rowcount'),
      skeletonRows: document.querySelectorAll('[aria-hidden="true"] .ssg-skeleton, .ssg-skeleton-row, [class*="skeleton"]').length,
      bottomBar: document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.textContent,
      pager: document.querySelector('.ssg-pager')?.outerHTML?.slice(0, 2000),
    };
  });
  console.log('LOADING', JSON.stringify(loadingInfo, null, 1));
  await page.waitForFunction(() => !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'shots/02-loaded.png' });
  const info = await page.evaluate(() => {
    const grid = document.querySelector('[role="grid"]');
    const rows = [...document.querySelectorAll('[role="row"][aria-rowindex]')].map((r) => r.getAttribute('aria-rowindex'));
    return {
      rowcount: grid?.getAttribute('aria-rowcount'),
      rowIndexes: [...new Set(rows)].slice(0, 30),
      pager: document.querySelector('.ssg-pager')?.outerHTML,
      bottomBar: document.querySelector('.ssg-pager')?.parentElement?.outerHTML?.slice(0, 3000),
      pageInfo: window.__pg4?.main.current?.getPageInfo(),
    };
  });
  console.log('LOADED', JSON.stringify(info, null, 1));
  console.log('LOGS', logs.join('\n'));
  await browser.close();
})();
