const { open } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  for (const w of [0, 1000, 3000, 6000]) {
    const { browser, page, logs } = await open('/');
    await page.evaluate(() => {
      window.__menuLog = [];
      new MutationObserver((ms) => { for (const m of ms) { for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches?.('[role=menu]') || n.querySelector?.('[role=menu]'))) window.__menuLog.push(['add', Math.round(performance.now())]); for (const n of m.removedNodes) if (n.nodeType === 1 && (n.matches?.('[role=menu]') || n.querySelector?.('[role=menu]'))) window.__menuLog.push(['rm', Math.round(performance.now())]); } }).observe(document.body, { childList: true, subtree: true });
      document.addEventListener('contextmenu', (e) => window.__menuLog.push(['ctxmenu', e.defaultPrevented, Math.round(performance.now())]), true);
      window.addEventListener('scroll', () => window.__menuLog.push(['scroll']), true);
    });
    await sleep(w);
    const cell = page.locator(`[data-row-key="SKU-0016"] [data-ssg-col-key="qty"]`).first();
    await cell.click({ button: 'right' });
    await sleep(600);
    const items = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()));
    console.log('wait', w, 'items', JSON.stringify(items), 'log', JSON.stringify(await page.evaluate(() => window.__menuLog.slice(0, 12))), 'lastCtx', JSON.stringify(await page.evaluate(() => window.__lastCtx ?? null)), logs.join(' '));
    await browser.close();
  }
})();
