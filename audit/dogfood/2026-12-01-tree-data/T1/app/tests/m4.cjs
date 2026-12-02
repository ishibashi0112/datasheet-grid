// 最小再現: revealRow の直後の getViewRowIndex / selectCell
const { openStatic } = require('./static.cjs');
(async () => {
  for (const dist of ['dist-dev', 'dist']) {
    const { browser, page, logs } = await openStatic('mini', dist, '?mode=tree&depth=0');
    const r = await page.evaluate(async () => {
      const gr = window.__app.grid();
      const out = { before: gr.getViewRowIndex('d2-s3') };
      gr.revealRow('d2-s3');
      out.sync = gr.getViewRowIndex('d2-s3');
      out.closedSync = gr.getState().closedTreeRows;
      gr.selectCell(Math.max(out.sync, 9), 0); // 開いた後の位置(9)を直接渡しても
      out.activeSync = gr.getActiveCell();
      await new Promise((r) => requestAnimationFrame(() => r()));
      out.afterFrame = gr.getViewRowIndex('d2-s3');
      out.activeAfter = gr.getActiveCell();
      const el = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${out.activeAfter.row}"]`);
      out.activeRowKey = el?.getAttribute('data-row-key');
      return out;
    });
    console.log(dist, JSON.stringify(r));
    if (logs.length) console.log('  ', logs.join('\n   '));
    await browser.close();
  }
})();
