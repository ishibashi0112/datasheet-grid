// 縦にスクロールして表示の順の行をすべて集める
module.exports = async function collect(page, { cols = [] } = {}) {
  const all = new Map();
  let top = 0;
  for (let i = 0; i < 400; i++) {
    await page.evaluate((t) => window.__rd2.grid().setScrollPosition({ top: t }), top);
    await page.waitForTimeout(70);
    const batch = await page.evaluate((cols) => [...document.querySelectorAll('[data-pane="left"][data-row-key]')].map((r) => {
      const center = [...document.querySelectorAll(`[data-row-key="${r.dataset.rowKey}"]`)].find((x) => x.dataset.pane !== 'left') ;
      const vals = {};
      for (const c of cols) vals[c] = (center ?? r).querySelector(`[data-ssg-col-key="${c}"]`)?.textContent ?? null;
      return { idx: Number(r.dataset.rowIndex), key: r.dataset.rowKey, removed: r.classList.contains('ssg-body-row--removed'), added: r.classList.contains('ssg-body-row--added'), vals };
    }), cols);
    for (const b of batch) all.set(b.idx, b);
    const max = await page.evaluate(() => { const s = [...document.querySelectorAll('*')].find((e) => e.classList?.contains('ssg-root')); return null; });
    const before = top;
    top += 500;
    const st = await page.evaluate(() => { const g = document.querySelector('.ssg-root'); const sc = [...g.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== 'visible'); return sc ? { top: sc.scrollTop, max: sc.scrollHeight - sc.clientHeight } : null; });
    if (st && st.top >= st.max - 1 && i > 0) break;
    void before; void max;
  }
  await page.evaluate(() => window.__rd2.grid().setScrollPosition({ top: 0 }));
  return [...all.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
};
