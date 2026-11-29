const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  await g("grid.setColumnGroupOpen('h1', false)");
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const cell = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="q1"]');
    const dump = (el, d = 0) => {
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      let s = `${'  '.repeat(d)}<${el.tagName.toLowerCase()} class="${el.className}"> ${Math.round(r.x)},${Math.round(r.width)} display=${cs.display} pos=${cs.position} overflow=${cs.overflow} minW=${cs.minWidth} flex=${cs.flex} z=${cs.zIndex}\n`;
      for (const c of el.children) s += dump(c, d + 1);
      return s;
    };
    const t = cell.querySelector('.ssg-col-group-toggle').getBoundingClientRect();
    const hit = document.elementFromPoint(t.x + t.width / 2, t.y + t.height / 2);
    return dump(cell) + `\nhit at toggle center: <${hit.tagName} class="${hit.className}"> text=${hit.textContent}`;
  });
  console.log(info);
  await browser.close();
})();
