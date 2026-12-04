// 名札が上の行の文字を隠すか(すべての列 × 人)
const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(`http://localhost:5675/?presence=off`, { dsf: 2 });
  const cols = ['id', 'date', 'slot', 'staff', 'store', 'role', 'memo'];
  const results = [];
  for (const [ci, col] of cols.entries()) {
    await page.evaluate(([col]) => { const a = window.__app; const keys = a.rawRows().map((r) => r.id); a.setPeople((l) => l.map((p, i) => ({ ...p, rowKey: keys[3 + i * 4], columnKey: col }))); a.setExtra([{ id: 'wide', rowKeys: keys.slice(20, 22), columnKeys: [col], label: 'AI が取り込みで直したセル(要確認)', color: '#7c3aed' }]); a.flush(); }, [col]);
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const out = [];
      for (const lab of document.querySelectorAll('.ssg-range-decoration-label')) {
        const lr = lab.getBoundingClientRect();
        if (!lr.width) continue;
        // ラベルと重なる文字(上の行の .ssg-cell-value の中の文字の範囲)
        const hits = [];
        for (const v of document.querySelectorAll('.ssg-body-cell .ssg-cell-value')) {
          const range = document.createRange(); range.selectNodeContents(v); const tr = range.getBoundingClientRect();
          if (!tr.width) continue;
          const ix = Math.min(lr.right, tr.right) - Math.max(lr.left, tr.left);
          const iy = Math.min(lr.bottom, tr.bottom) - Math.max(lr.top, tr.top);
          if (ix > 1 && iy > 1) hits.push(`${v.closest('[data-row-key]').getAttribute('data-row-key')}/${v.closest('[data-ssg-col-key]').getAttribute('data-ssg-col-key')} "${v.textContent}" overlap ${ix.toFixed(0)}x${iy.toFixed(0)}`);
        }
        // 列見出しと重なるか
        for (const h of document.querySelectorAll('[role=columnheader]')) { const hr = h.getBoundingClientRect(); const iy = Math.min(lr.bottom, hr.bottom) - Math.max(lr.top, hr.top); const ix = Math.min(lr.right, hr.right) - Math.max(lr.left, hr.left); if (ix > 1 && iy > 1) hits.push('HEADER overlap'); }
        out.push({ label: lab.textContent, side: lab.className.replace('ssg-range-decoration-label', '').trim(), w: Math.round(lr.width), hits });
      }
      return out;
    });
    results.push({ col, r: r.filter((x) => x.hits.length) });
    if (ci === 5 || ci === 2 || ci === 1) await shot(page, `labels-${col}`);
  }
  for (const x of results) console.log(x.col, JSON.stringify(x.r));
  await browser.close();
})();
