const L = require('./lib.cjs');
(async () => {
  for (const mode of ['sync', 'flushSync', 'raf']) {
    const { browser, page, logs } = await L.open('?arrive=0&reveal=' + mode);
    await page.click('[data-testid=reveal]');
    await L.settle(page, 600);
    const info = await page.evaluate(() => ({ revealViewRow: window.__revealViewRow, now: window.__t2.grid().getViewRowIndex('deep-file'), active: window.__t2.grid().getActiveCell(), status: document.querySelector('[data-testid=status]').textContent.slice(0, 120) }));
    console.log(mode, JSON.stringify(info));
    await L.shot(page, 'reveal-' + mode);
    console.log(logs.join('\n'));
    await browser.close();
  }
})();
