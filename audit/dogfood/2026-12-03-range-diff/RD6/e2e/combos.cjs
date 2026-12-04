// ツリー・行グループ・ラベル行・サーバーサイドに baseline と範囲の飾りを足したとき
const { chromium } = require('playwright');
const path = require('path');
const { sleep, attachLogs, clickCell, takeLog, writeJson } = require('./lib.cjs');
const out = path.join(__dirname, '..', 'out', 'combos');
const BASE = process.env.BASE || 'http://localhost:5676';

const state = (page, h) =>
  page.evaluate((n) => {
    const g = window.__rd6.handles[n]?.current;
    const ch = g?.getChanges?.();
    const decos = [...document.querySelectorAll('.ssg-range-decoration')].map((d) => {
      const r = d.getBoundingClientRect();
      return { id: d.getAttribute('data-ssg-range-decoration'), cls: d.className.replace(/ssg-range-decoration/g, '~'), rect: [r.left, r.top, r.right, r.bottom].map(Math.round), label: d.querySelector('.ssg-range-decoration-label')?.textContent ?? null };
    });
    const rows = [...document.querySelectorAll('[data-pane="center"].ssg-body-row')]
      .map((r) => ({ key: r.getAttribute('data-row-key'), top: Math.round(r.getBoundingClientRect().top), b: Math.round(r.getBoundingClientRect().bottom), cls: r.className.replace(/ssg-body-row/g, '~'), text: r.innerText.replace(/\n/g, '|').slice(0, 60) }))
      .sort((a, b) => a.top - b.top);
    return {
      changes: ch ? { rowCount: ch.rowCount, cellCount: ch.cellCount, addedCount: ch.addedCount, removedCount: ch.removedCount, rows: ch.rows.map((x) => [x.rowKey, x.columnKeys]), added: ch.added?.map((x) => x.rowKey), removed: ch.removed?.map((x) => x.rowKey) } : null,
      bottom: document.querySelector('.ssg-bar--bottom')?.innerText.replace(/\n/g, ' | '),
      rootDiff: document.querySelector('.ssg-root')?.classList.contains('ssg-root--diff'),
      removedRows: [...document.querySelectorAll('.ssg-body-row--removed')].length,
      rows,
      decos,
    };
  }, h);
const cellRect = (page, rk, ck) =>
  page.evaluate(([rk, ck]) => {
    for (const row of document.querySelectorAll('.ssg-body-row')) {
      if (row.getAttribute('data-row-key') !== String(rk)) continue;
      const c = row.querySelector(`[data-ssg-col-key="${ck}"]`);
      if (c) { const r = c.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }
    }
    return null;
  }, [rk, ck]);

(async () => {
  const browser = await chromium.launch();
  const r = {};
  for (const view of ['tree', 'group', 'labels', 'ssrm']) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, reducedMotion: 'reduce' });
    const logs = [];
    attachLogs(page, logs);
    await page.goto(`${BASE}/?view=${view}&diff=1&deco=1`);
    await page.waitForSelector('.ssg-body-row');
    await sleep(1200);
    const v = (r[view] = {});
    v.initial = await state(page, view);
    await page.screenshot({ path: path.join(out, `${view}-01.png`) });
    if (view === 'tree') {
      v.cells = { s11h: await cellRect(page, 'sales-1-1', 'headcount'), s12b: await cellRect(page, 'sales-1-2', 'budget'), dev: await cellRect(page, 'dev', 'name'), dev1: await cellRect(page, 'dev-1', 'name'), dev2: await cellRect(page, 'dev-2', 'name') };
      await page.evaluate(() => window.__rd6.handles.tree.current.collapseAllTreeRows());
      await sleep(400);
      v.collapsed = await state(page, view);
      await page.evaluate(() => window.__rd6.handles.tree.current.expandAllTreeRows());
      await sleep(400);
      v.expanded = await state(page, view);
      // 削除の行 sales-1-3 の親を閉じても / revertChanges で戻ると
      await page.evaluate(() => window.__rd6.handles.tree.current.revertChanges());
      await sleep(600);
      v.reverted = await state(page, view);
      await page.screenshot({ path: path.join(out, `${view}-02-reverted.png`) });
    }
    if (view === 'group') {
      v.cells = { a1: await cellRect(page, 1, 'amount'), c4: await cellRect(page, 4, 'count') };
      await page.evaluate(() => window.__rd6.handles.group.current.revertChanges());
      await sleep(600);
      v.reverted = await state(page, view);
      await page.screenshot({ path: path.join(out, `${view}-02-reverted.png`) });
    }
    if (view === 'labels') {
      v.cells = { q2: await cellRect(page, 'q2', 'qty'), q3p: await cellRect(page, 'q3', 'price'), L2: await cellRect(page, 'L2', 'qty') };
      await page.evaluate(() => window.__rd6.handles.labels.current.revertChanges());
      await sleep(600);
      v.reverted = await state(page, view);
      await page.screenshot({ path: path.join(out, `${view}-02-reverted.png`) });
    }
    if (view === 'ssrm') {
      v.cells = { n2: await cellRect(page, 2, 'name') };
      await clickCell(page, 2, 'sales');
      await page.keyboard.type('123');
      await page.keyboard.press('Enter');
      await sleep(800);
      v.afterEdit = await state(page, view);
      await page.screenshot({ path: path.join(out, `${view}-02-edit.png`) });
    }
    v.console = logs;
    v.log = await takeLog(page).catch(() => null);
    await page.close();
  }
  writeJson(path.join(out, 'results.json'), r);
  await browser.close();
})();
