const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1400, height: 800 } });
  await L.openToolPanelColumns(page);
  await L.shot(page, '08-toolpanel');
  const html = await page.evaluate(() => document.querySelector('[role="dialog"]')?.outerHTML);
  require('fs').writeFileSync(__dirname + '/toolpanel.html', html || '');
  console.log((html || '').length);
  const tree = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    const out = [];
    d.querySelectorAll('[role="group"], button, input, [draggable], [data-ssg-tooltip]').forEach((e) => {
      out.push(`${e.tagName.toLowerCase()} role=${e.getAttribute('role')} aria-label=${e.getAttribute('aria-label')} aria-pressed=${e.getAttribute('aria-pressed')} tip=${e.getAttribute('data-ssg-tooltip')} text=${(e.textContent || '').trim().slice(0, 30)} cls=${e.className}`);
    });
    return out;
  });
  console.log(tree.join('\n'));
  await browser.close();
})();
