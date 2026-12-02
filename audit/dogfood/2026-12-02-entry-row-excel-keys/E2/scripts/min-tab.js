const { open, printLogs } = require('./lib');
const snap = (page) => page.evaluate(() => ({ rows: window.__rows.length, lastRow: window.__rows.at(-1).name, ae: document.activeElement?.outerHTML.slice(0, 60), active: (() => { const a = document.querySelector('[id$="-active-cell"]'); return a ? a.closest('[role=row]')?.getAttribute('data-row-key') + '/' + a.getAttribute('data-ssg-col-key') : null; })(), newRow: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row') }));
(async () => {
  for (const v of ['ro', 'ro-track']) {
    const { browser, page, logs } = await open({ path: '/min?v=' + v });
    const k = page.keyboard;
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.type('Durian');
    await k.press('Tab');
    await k.type('4');
    await k.press('Tab');
    await page.waitForTimeout(200);
    console.log(v, 'after Tab from qty (last editable):', await snap(page));
    await k.press('Tab');
    console.log(v, 'after Tab from code (last col, read-only) immediately:', await snap(page));
    await page.waitForTimeout(400);
    console.log(v, '  +400ms:', await snap(page));
    printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR'));
    await browser.close();
  }
})();
