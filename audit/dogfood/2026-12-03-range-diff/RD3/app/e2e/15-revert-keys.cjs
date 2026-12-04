const { open, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=200' });
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(800);
  const r = await page.evaluate(async () => {
    const g = window.__app.grid();
    const raf = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    const out = {};
    g.revertChanges(['P000254']); await raf();
    const rows = window.__app.rows();
    const i = rows.findIndex((x) => x.code === 'P000254');
    out.removedRestored = { index: i, prev: rows[i - 1]?.code, next: rows[i + 1]?.code, bar: document.querySelector('.ssg-bar-chip--diff')?.textContent };
    g.revertChanges(['P000407-N1']); await raf();
    out.addedReverted = { exists: window.__app.rows().some((x) => x.code === 'P000407-N1'), bar: document.querySelector('.ssg-bar-chip--diff')?.textContent };
    return out;
  });
  console.log(JSON.stringify(r));
  console.log(logs.join('\n'));
  await browser.close();
})();
