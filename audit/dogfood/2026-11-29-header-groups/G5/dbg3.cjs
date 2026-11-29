const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({});
  const r = await page.evaluate(() => {
    const grid = document.querySelector('[role=grid]');
    const rows = [...grid.querySelectorAll('[role=row]')].slice(0, 12);
    return rows.map((row) => {
      const b = row.getBoundingClientRect();
      const path = [];
      let e = row.parentElement;
      while (e && e !== grid && path.length < 3) { path.push((e.className || e.tagName).toString().split(' ')[0]); e = e.parentElement; }
      return `rowindex=${row.getAttribute('aria-rowindex')} y=${Math.round(b.top)} cls=${row.className.split(' ')[0]} parent=${path.join('<')} text="${row.textContent.trim().slice(0, 30)}"`;
    }).join('\n');
  });
  console.log(r);
  await browser.close();
})();
