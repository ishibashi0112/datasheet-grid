const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  for (const [scrollTo, align, rk] of [[59, 'center', 70], [39, 'start', 40], [39, 'start', 45]]) {
    const { browser, page } = await open();
    await clickCell(page, 50, 'team');
    await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('営業2課'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    await page.evaluate(({ s, a }) => window.__grid.scrollToRow(s, { align: a }), { s: scrollTo, a: align }); await page.waitForTimeout(400);
    const p = await pt(page, rk, 'team');
    const hit = await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); const r = el && el.closest('[data-row-key]'); return (r && r.getAttribute('data-row-key')) + ' ' + (el && el.className); }, p);
    await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(400);
    const ctx = await page.evaluate(() => window.__ctx && window.__ctx.at(-1));
    const n = await logLen(page);
    const item = await page.$('[role=menuitem]:has-text("このセルの変更を取り消す")');
    if (item) { await item.click(); await page.waitForTimeout(400); }
    pr(`scroll ${scrollTo}/${align} right-click row ${rk}: hit host ${hit}`, ctx && ctx.target, 'reverted', (await logSince(page, n)).map((e) => e.ids));
    await browser.close();
  }
})();
