const { open, BASE } = require('./lib.cjs');
(async () => {
  const path = process.argv[2] || '/employees/ssr-pinned';
  const tag = process.argv[3] || 'dev';
  const { browser, page, logs } = await open({ colorScheme: 'dark' });
  await page.goto(BASE + path);
  await page.waitForSelector('.ssg-col-group-cell');
  await page.waitForTimeout(1200);
  const info = () => page.evaluate(() => {
    const cs = (s) => { const el = document.querySelector(s); if (!el) return null; const c = getComputedStyle(el); return { bg: c.backgroundColor, fg: c.color, border: c.borderRightColor + '/' + c.borderBottomColor }; };
    return {
      htmlClass: document.documentElement.className,
      root: cs('.ssg-root'),
      headerCell: cs('.ssg-header-row .ssg-header-cell[data-ssg-col-key="email"]'),
      groupPlain: cs('.ssg-col-group-cell[data-ssg-col-group="attCur"]'),
      groupBasic: cs('.ssg-col-group-cell[data-ssg-col-group="basic"]'),
      groupBlockLeft: cs('.ssg-col-group-block[data-pane="left"]'),
      bodyCell: cs('.ssg-body-cell[data-ssg-col-key="email"]'),
    };
  });
  console.log('dark:', JSON.stringify(await info(), null, 1));
  await page.screenshot({ path: `shots/07-${tag}-dark.png`, clip: { x: 0, y: 0, width: 1400, height: 420 } });
  // ライトへ切り替え
  await page.click('[data-testid=theme-toggle]');
  await page.waitForTimeout(600);
  console.log('light:', JSON.stringify(await info(), null, 1));
  await page.screenshot({ path: `shots/07-${tag}-light.png`, clip: { x: 0, y: 0, width: 1400, height: 420 } });
  // 列メニューを開いてポップオーバーの色
  await page.click('[data-testid=theme-toggle]');
  await page.waitForTimeout(400);
  const h = await page.locator('.ssg-header-row [data-ssg-col-key="email"]').boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height - 8);
  await page.waitForTimeout(200);
  await page.mouse.click(...(await (async () => { const b = await page.locator('.ssg-header-row [data-ssg-col-key="email"] .ssg-icon-btn').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; })()));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `shots/07-${tag}-dark-menu.png` });
  console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
  await browser.close();
})();
