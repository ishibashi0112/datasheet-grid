// revertChanges / applyRows の直後の getChanges() はその変更を含むか
const { open, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=none&rows=20000' });
  await page.waitForFunction(() => /追加 \d+ 行/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '') && !/比べ/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 100, timeout: 60000 });
  await sleep(1000);
  const r = await page.evaluate(async () => {
    const g = window.__app.grid();
    const snap = (label) => { const c = g.getChanges(); return `${label}: removed=${c.removedCount} added=${c.addedCount} cells=${c.cellCount} | bar=${document.querySelector('.ssg-bar-chip--diff')?.textContent}`; };
    const raf = () => new Promise((r) => requestAnimationFrame(r));
    const out = [snap('start')];
    const removedKey = g.getChanges().removed[0].rowKey;
    g.revertChanges([removedKey]);
    out.push(snap('sync after revertChanges([removed])'));
    await raf(); out.push(snap('1 raf'));
    await raf(); out.push(snap('2 raf'));
    await new Promise((r) => setTimeout(r, 100)); out.push(snap('100ms'));
    await new Promise((r) => setTimeout(r, 500)); out.push(snap('600ms'));
    // 変更のセルを applyRows で戻す
    const ch = g.getChanges().rows[0];
    g.applyRows((prev) => prev.map((row) => (row.code === ch.rowKey ? ch.original : row)));
    out.push(snap('sync after applyRows(original)'));
    await new Promise((r) => setTimeout(r, 300)); out.push(snap('300ms'));
    return out;
  });
  console.log(r.join('\n'));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
