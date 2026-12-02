const { open, shot, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ dsf: 1 });
  await page.click('[data-testid="toggle-dark"]');
  await page.waitForTimeout(400);
  const k = '2026-11-01-E1002';
  await shot(page, 'dark-00');
  await clickCell(page, k, 'day'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  await shot(page, 'dark-calendar', { clip: { x: 0, y: 120, width: 700, height: 420 } });
  await page.keyboard.press('Escape');
  await clickCell(page, k, 'rest'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  await shot(page, 'dark-list', { clip: { x: 400, y: 120, width: 500, height: 400 } });
  await page.keyboard.press('Escape');
  await clickCell(page, k, 'approvedAt'); await page.keyboard.type('zz'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  await shot(page, 'dark-datetime-invalid', { clip: { x: 600, y: 120, width: 600, height: 460 } });
  await page.keyboard.press('Escape');
  await clickCell(page, k, 'start'); await page.keyboard.type('xx'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await shot(page, 'dark-time-invalid', { clip: { x: 300, y: 120, width: 500, height: 200 } });
  await page.keyboard.press('Escape');
  // horizontal: narrow viewport to scroll horizontally and check popup positioning near pinned
  await page.setViewportSize({ width: 800, height: 700 });
  await page.waitForTimeout(300);
  await clickCell(page, k, 'approvedAt'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  await shot(page, 'dark-narrow-datetime');
  // scroll horizontally while open
  await page.evaluate(() => { const g = window.__app.grid(); g.setScrollPosition({ left: 0 }); });
  await page.waitForTimeout(400);
  await shot(page, 'dark-narrow-datetime-scrolled');
  const popVis = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (!d) return 'none'; const r = d.getBoundingClientRect(); return { vis: getComputedStyle(d).visibility, display: getComputedStyle(d).display, x: r.x, y: r.y }; });
  console.log('popup after h-scroll:', JSON.stringify(popVis));
  await page.keyboard.press('Escape');
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
