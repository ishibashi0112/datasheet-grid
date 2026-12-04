// 枠の四角と範囲のセルの四角の照らし合わせ(見えている範囲)
module.exports = async function decoCheck(page) {
  return page.evaluate(() => {
    const decos = [...document.querySelectorAll('.ssg-range-decoration')];
    const out = { frames: decos.length, ok: 0, bad: [] };
    const cellRect = (rk, ck) => {
      for (const r of document.querySelectorAll(`[data-row-key="${rk}"]`)) {
        if (r.classList.contains('ssg-body-row--removed')) continue;
        const c = r.querySelector(`[data-ssg-col-key="${ck}"]`);
        if (c) return c.getBoundingClientRect();
      }
      return null;
    };
    for (const d of decos) {
      const id = d.getAttribute('data-ssg-range-decoration');
      const b = d.getBoundingClientRect();
      let col = null;
      if (id.startsWith('recount-')) col = 'qty';
      else if (id === 'price-review') col = 'unitPrice';
      else if (id === 'counter-sato') col = 'warehouse';
      else continue;
      // 枠の中心にある行のキー
      const midY = b.top + Math.min(b.height / 2, 18);
      const rowEls = [...document.querySelectorAll('[data-row-key]')].filter((r) => { const rb = r.getBoundingClientRect(); return rb.top <= midY && rb.bottom > midY && !r.classList.contains('ssg-body-row--removed'); });
      const rk = rowEls[0]?.getAttribute('data-row-key');
      const c = rk ? cellRect(rk, col) : null;
      const expectedKey = id.startsWith('recount-') ? id.slice(8) : null;
      const dx = c ? Math.abs(c.left - b.left) : 999;
      const dy = c ? Math.abs(c.top - b.top) : 999;
      const good = c && dx <= 2 && dy <= 2 && (!expectedKey || expectedKey === rk);
      if (good) out.ok++;
      else out.bad.push({ id, deco: [b.left, b.top, b.width, b.height].map(Math.round), rk, cell: c ? [c.left, c.top, c.width, c.height].map(Math.round) : null });
    }
    return out;
  });
};
