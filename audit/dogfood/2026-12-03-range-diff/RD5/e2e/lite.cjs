const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const v of ['0', '1', '2']) {
    const page = await browser.newPage();
    const logs = []; page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`)); page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
    await page.goto(`http://localhost:5675/lite/?v=${v}`); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(800);
    const r = await page.evaluate(() => ({ diff: document.querySelector('.ssg-root').classList.contains('ssg-root--diff'), bar: document.querySelector('.ssg-bar-chip--diff')?.textContent ?? document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null, decos: document.querySelectorAll('.ssg-range-decoration').length, next: (() => { try { return window.__lite.grid.goToNextChange(); } catch (e) { return 'throw ' + e.message; } })(), changes: window.__lite.grid.getChanges() }));
    console.log('v=' + v, JSON.stringify({ ...r, changes: { cells: r.changes.cellCount, added: r.changes.addedCount, removed: r.changes.removedCount } }));
    console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence|in <|at http/.test(l)).join('\n'));
    await page.close();
  }
  await browser.close();
})();
