const { open, BASE } = require('./lib.cjs');
(async () => {
  const tag = process.argv[2] || 'dev';
  const cycles = Number(process.argv[3] || 10);
  const target = process.argv[4] || 'employees';
  const isGrid = target !== 'plain';
  const { browser, page, logs, context } = await open();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const m = await cdp.send('Performance.getMetrics');
    const get = (n) => m.metrics.find((x) => x.name === n)?.value;
    return { heapMB: +(get('JSHeapUsedSize') / 1048576).toFixed(1), nodes: get('Nodes'), listeners: get('JSEventListeners') };
  };
  await page.goto(BASE + '/');
  await page.waitForTimeout(1000);
  const results = [];
  for (let i = 0; i < cycles; i++) {
    await page.click(`[data-testid=nav-${target}]`);
    if (isGrid) await page.waitForSelector('.ssg-body-cell'); else await page.waitForSelector('td');
    await page.waitForTimeout(600);
    // 毎回少し触る: 連絡先を閉じる → 見出しを選ぶ
    if (target === 'employees' && i % 2 === 0) {
      const b = await page.locator('.ssg-col-group-cell[data-ssg-col-group="contact"] .ssg-col-group-toggle').boundingBox();
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(200);
    }
    const closedOnEnter = isGrid ? await page.evaluate(() => window.__grid?.getState().closedColumnGroups) : null;
    await page.click('[data-testid=nav-settings]');
    await page.waitForSelector('text=通知やアカウントの設定');
    await page.waitForTimeout(300);
    const leftovers = await page.evaluate(() => ({ roots: document.querySelectorAll('.ssg-root').length, portals: document.querySelectorAll('.ssg-tooltip, .ssg-popover, .ssg-menu-panel').length, probes: document.querySelectorAll('.ssg-token-probe').length }));
    if (i === 0 || i === cycles - 1 || i % 5 === 4) results.push({ i, closedOnEnter, leftovers, ...(await heap()) });
  }
  console.log(JSON.stringify(results, null, 0));
  console.log(logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l)).join('\n'));
  await browser.close();
})();
