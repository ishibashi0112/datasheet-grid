const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.screenshot({ path: 'shots/02-header-zoom.png', clip: { x: 0, y: 125, width: 900, height: 160 } });
  const info = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.ssg-col-group-cell, [role="row"]').forEach((el) => {
      if (el.getAttribute('role') === 'row' && !el.className.includes('header')) return;
      const r = el.getBoundingClientRect();
      out.push(`${el.getAttribute('role')} ${el.className.slice(0, 80)} ri=${el.getAttribute('aria-rowindex')} ci=${el.getAttribute('aria-colindex')} cs=${el.getAttribute('aria-colspan')} g=${el.getAttribute('data-ssg-col-group')} text=${el.textContent.trim().slice(0, 40)} rect=${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)}`);
    });
    return out;
  });
  console.log(info.join('\n'));
  await browser.close();
})();
