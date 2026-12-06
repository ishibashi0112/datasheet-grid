const { open, shot } = require('./common.cjs');
(async () => {
  const base = process.argv[2] || 'http://localhost:5685';
  const { browser, page, logs } = await open(`${base}/?mode=signal&theme=dark&delay=1500&savefail=0`, { context: { colorScheme: 'dark' } });
  await page.addStyleTag({ content: 'body{background:#1a1b1e;color:#ddd}' });
  await page.waitForTimeout(300);
  await shot(page, 't17-dark-skeleton.png');
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__pg5.grid().setPage(3));
  await page.waitForTimeout(300);
  await page.click('[data-testid="reload"]');
  await page.waitForTimeout(400);
  await shot(page, 't17-dark-reloading.png');
  // ツールチップ(‹ の上にマウス)
  await page.waitForTimeout(1500);
  await page.hover('.ssg-pager button[aria-label="次のページ"]');
  await page.waitForTimeout(900);
  await shot(page, 't17-dark-pager-tooltip.png', { clip: { x: 700, y: 700, width: 580, height: 100 } });
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
