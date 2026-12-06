const { chromium } = require('playwright');
(async () => {
  const port = process.argv[2] || '5686';
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  const msgs = [];
  p.on('console', (m) => msgs.push(`[${m.type()}] ${m.text()}`));
  p.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`));
  await p.goto(`http://localhost:${port}/?delay=300#/orders`);
  await p.waitForTimeout(200);
  await p.screenshot({ path: `../shots/peek-loading-${port}.png` });
  await p.waitForFunction(() => !document.querySelector('.veil'));
  await p.waitForTimeout(500);
  await p.screenshot({ path: `../shots/peek-${port}.png` });
  const info = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 6).map((r) => ({ cls: r.className, pane: r.getAttribute('data-pane'), ri: r.getAttribute('data-row-index'), ari: r.getAttribute('aria-rowindex'), txt: r.textContent.slice(0, 60) }));
    const root = document.querySelector('.ssg-root');
    return { rootCls: root?.className, rows, bottom: document.querySelector('.my-bottombar')?.textContent };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(msgs.join('\n'));
  await b.close();
})();
