const L = require('./lib.cjs');
(async () => {
  for (const icon of ['tree', 'kind']) {
    for (const dark of [false, true]) {
      const { browser, page, logs } = await L.open('?arrive=0&reveal=flushSync&icon=' + icon, { dsf: 2 });
      if (dark) { await page.click('[data-testid=dark]'); await L.settle(page, 200); }
      // 空のフォルダを探して見せる
      const empty = await page.evaluate(() => {
        const rows = window.__t2.rows();
        const hasKid = new Set(rows.map((r) => r.parentId));
        const byId = new Map(rows.map((r) => [r.id, r]));
        const home = rows.find((r) => r.name === 'ホーム' && !r.parentId).id;
        const depth = (r) => { let d = 0; let p = r.parentId; while (p) { d++; p = byId.get(p).parentId; } return d; };
        const es = rows.filter((r) => r.kind === 'folder' && !hasKid.has(r.id)); es.sort((a, b) => depth(a) - depth(b)); const e = es[0];
        return e && e.id;
      });
      await page.evaluate((k) => window.__t2.grid().revealRow(k), empty);
      await L.settle(page, 500);
      await page.evaluate((k) => { const g = window.__t2.grid(); g.selectCell(g.getViewRowIndex(k), 0); }, empty);
      await L.settle(page, 300);
      const box = await L.rowBox(page, empty);
      const clip = { x: 0, y: Math.max(0, box.y - 150), width: 760, height: 330 };
      await page.screenshot({ path: `${L.SHOTS}/look-${icon}-${dark ? 'dark' : 'light'}.png`, clip });
      const style = await page.evaluate((k) => {
        const cell = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] .ssg-tree-cell`);
        const sp = cell.querySelector('.ssg-tree-spacer');
        const row = document.querySelector('.ssg-body-row[data-pane="center"] .ssg-tree-toggle');
        const cs = getComputedStyle(row);
        return { spacerW: sp && sp.getBoundingClientRect().width, toggleW: row.getBoundingClientRect().width, toggleBg: cs.backgroundColor, toggleBorder: cs.borderStyle + ' ' + cs.borderWidth, toggleFont: cs.fontSize, toggleColor: cs.color, cursor: cs.cursor, padding: cs.padding };
      }, empty);
      console.log(icon, dark ? 'dark' : 'light', JSON.stringify(style));
      if (logs.length) console.log(logs.join('\n'));
      await browser.close();
    }
  }
})();
