const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const r = await page.evaluate(async () => {
    const gr = window.__app.grid();
    gr.collapseAllTreeRows();
    const out = {};
    out.afterCollapseSync = gr.getViewRowIndex('mfg-d2-s5-t4');
    await new Promise((r) => setTimeout(r, 300));
    gr.revealRow('mfg-d2-s5-t4');
    out.afterRevealSync = gr.getViewRowIndex('mfg-d2-s5-t4');
    out.closedSync = gr.getState().closedTreeRows.includes('mfg-d2-s5');
    await Promise.resolve();
    out.afterMicrotask = gr.getViewRowIndex('mfg-d2-s5-t4');
    await new Promise((r) => requestAnimationFrame(() => r()));
    out.afterRaf = gr.getViewRowIndex('mfg-d2-s5-t4');
    await new Promise((r) => setTimeout(r, 300));
    out.after300 = gr.getViewRowIndex('mfg-d2-s5-t4');
    // setTreeRowOpen でも
    gr.setTreeRowOpen('mfg-d2-s5', false);
    out.afterCloseSync = gr.getViewRowIndex('mfg-d2-s5-t4');
    out.closedAfterCloseSync = gr.getState().closedTreeRows.includes('mfg-d2-s5');
    await new Promise((r) => setTimeout(r, 300));
    out.afterClose300 = gr.getViewRowIndex('mfg-d2-s5-t4');
    // expandAll の直後
    gr.expandAllTreeRows();
    out.afterExpandAllSync = gr.getViewRowIndex('mfg-d2-s5-t4');
    await new Promise((r) => setTimeout(r, 300));
    out.afterExpandAll300 = gr.getViewRowIndex('mfg-d2-s5-t4');
    // selectCell を revealRow の直後に(行番号を後で引く)
    gr.collapseAllTreeRows();
    await new Promise((r) => setTimeout(r, 300));
    gr.revealRow('mfg-d2-s5-t4');
    gr.selectCell(15, 0);
    out.acAfterSelect = gr.getActiveCell();
    await new Promise((r) => setTimeout(r, 300));
    out.acAfterSelect300 = gr.getActiveCell();
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
