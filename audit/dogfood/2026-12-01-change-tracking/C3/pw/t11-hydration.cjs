const { open, BASE } = require('./lib.cjs');
(async () => {
  for (const theme of ['light', 'dark']) {
    const { browser, context, page, logs } = await open();
    await context.addInitScript((t) => { try { localStorage.setItem('theme', t); } catch {} }, theme);
    const resp = await page.goto(BASE + '/employees', { waitUntil: 'networkidle' });
    await page.waitForSelector('.ssg-body-cell[data-ssg-col-key="nameEn"]');
    await page.waitForTimeout(1000);
    const html = await resp.text();
    const ssr = { hasRoot: html.includes('ssg-root'), rowsInHtml: (html.match(/data-row-key=/g) || []).length, unsavedInHtml: html.includes('unsaved') };
    console.log(theme, 'SSR', ssr, 'logs:', JSON.stringify(logs.filter((l) => l.type !== 'log' && l.type !== 'info')));
    await page.screenshot({ path: `../shots/60-load-${theme}.png` });
    await browser.close();
  }
})();
