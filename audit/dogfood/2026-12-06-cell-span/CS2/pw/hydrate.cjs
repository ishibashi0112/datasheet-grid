const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3762';
(async () => {
  const browser = await chromium.launch();
  for (const [label, vp, dark, path] of [['desktop light', { width: 1400, height: 900 }, false, '/'], ['desktop dark', { width: 1400, height: 900 }, true, '/'], ['mobile', { width: 390, height: 844 }, false, '/'], ['next week', { width: 1400, height: 900 }, false, '/?week=2026-12-14'], ['tall viewport', { width: 1400, height: 2000 }, false, '/']]) {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: label === 'mobile', isMobile: label === 'mobile' });
    if (dark) await ctx.addInitScript(() => localStorage.setItem('theme', 'dark'));
    const page = await ctx.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(`[${m.type()}] ${m.text().slice(0, 400)}`));
    page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
    await page.goto(BASE + path);
    await page.waitForSelector('.ssg-body-cell');
    await page.waitForTimeout(1500);
    const n = await page.evaluate(() => ({ spans: document.querySelectorAll('.ssg-body-cell--spanned').length, dark: document.documentElement.className }));
    console.log(label, JSON.stringify(n));
    const rel = logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh'));
    console.log(rel.length ? '  ' + rel.join('\n  ') : '  (no console)');
    await ctx.close();
  }
  await browser.close();
})();
