const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const input = page.getByPlaceholder('グローバルフィルター');
  await input.click();
  await page.keyboard.type('議事録', { delay: 50 });
  await page.waitForTimeout(5000);
  const res = await page.evaluate(() => {
    const rows = window.__t2.rows();
    const byId = new Map(rows.map((r) => [r.id, r]));
    const out = {};
    for (const k of ['ndf6', 'nh14']) {
      const r = byId.get(k);
      const kids = rows.filter((c) => c.parentId === k);
      const el = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`);
      out[k] = { name: r.name, kind: r.kind, kids: kids.length, kidsMatch: kids.filter((c) => c.name.includes('議事録')).length, html: el.outerHTML.slice(0, 1800) };
    }
    const q = '議事録';
    const keys = ['name', 'size', 'type', 'modifiedAt', 'owner'];
    out.matched = rows.filter((r) => keys.some((k) => r[k] != null && String(r[k]).includes(q))).length;
    out.matchedLeaf = rows.filter((r) => r.kind === 'file' && r.name.includes(q)).length;
    return out;
  });
  console.log(JSON.stringify(res, null, 1));
  await L.shot(page, 'filter-folder-noKids');
  await browser.close();
})();
