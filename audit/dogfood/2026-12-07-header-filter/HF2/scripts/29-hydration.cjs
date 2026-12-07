const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3772';
(async () => {
  const browser = await chromium.launch();
  for (const [path, scheme] of [['/orders?order=SO-12&orderOr=SO-149', 'light'], ['/orders', 'dark'], ['/variants/no-part', 'light']]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: scheme, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
    // capture server html before hydration by disabling JS in a second context
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const after = await page.evaluate(() => ({
      fields: [...document.querySelectorAll('.ssg-header-filter-cell[data-ssg-header-filter-key]')].map((c) => c.getAttribute('data-ssg-header-filter-key') + '=' + (c.querySelector('input')?.value ?? c.querySelector('.ssg-header-filter-summary')?.textContent)).join(' | '),
      counts: window.__hf2.grid.getRowCounts(),
      rowcount: document.querySelector('[role=grid]')?.getAttribute('aria-rowcount'),
      filterRowIdx: [...document.querySelectorAll('.ssg-header-filter-row')].map((r) => r.getAttribute('aria-rowindex')).join(','),
      firstDataRowIdx: document.querySelector('.ssg-body-row')?.getAttribute('aria-rowindex'),
      state: JSON.stringify(window.__hf2.grid.getState().filters.columnFilters.orderNo ?? null),
    }));
    const noJs = await browser.newContext({ javaScriptEnabled: false, colorScheme: scheme });
    const p2 = await noJs.newPage();
    await p2.goto(BASE + path);
    const ssr = await p2.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell[data-ssg-header-filter-key]')].map((c) => c.getAttribute('data-ssg-header-filter-key') + '=' + (c.querySelector('input')?.value ?? c.querySelector('.ssg-header-filter-summary')?.textContent)).join(' | '));
    await p2.screenshot({ path: `shots/29-ssr-nojs${path.replace(/[/?=&]/g, '_')}.png` });
    await noJs.close();
    console.log('=====', path, scheme);
    console.log('SSR fields   :', ssr);
    console.log('hydrated     :', JSON.stringify(after));
    console.log(logs.filter((l) => !l.includes('DevTools') && !l.includes('HMR')).join('\n') || '(no console)');
    await context.close();
  }
  await browser.close();
})();
