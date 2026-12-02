const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const empty = await page.evaluate(() => {
    const rows = window.__t2.rows();
    const hasKid = new Set(rows.map((r) => r.parentId));
    const byId = new Map(rows.map((r) => [r.id, r]));
    const depth = (r) => { let d = 0; let p = r.parentId; while (p) { d++; p = byId.get(p).parentId; } return d; };
    const es = rows.filter((r) => r.kind === 'folder' && !hasKid.has(r.id)); es.sort((a, b) => depth(a) - depth(b)); const e = es[0];
    const path = []; let c = e; while (c) { path.unshift(c.name + '(' + c.id + ')'); c = c.parentId ? byId.get(c.parentId) : null; }
    return { id: e.id, path: path.join('/') };
  });
  console.log(JSON.stringify(empty));
  await page.evaluate((k) => window.__t2.grid().revealRow(k), empty.id);
  await L.settle(page, 500);
  console.log(JSON.stringify(await page.evaluate((k) => ({ vi: window.__t2.grid().getViewRowIndex(k), range: window.__t2.grid().getVisibleRowRange(), top: document.querySelector('.ssg-scroll-container').scrollTop, rendered: !!document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`) }), empty.id)));
  console.log('events', JSON.stringify(await page.evaluate(() => window.__t2.treeOpenEvents)));
  console.log(logs.join('\n'));
  await browser.close();
})();
