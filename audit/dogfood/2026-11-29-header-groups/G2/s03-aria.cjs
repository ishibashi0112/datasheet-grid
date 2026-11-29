const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  const info = await page.evaluate(() => {
    const out = [];
    const grid = document.querySelector('[role="grid"], [role="treegrid"]');
    out.push(`grid role=${grid?.getAttribute('role')} rowcount=${grid?.getAttribute('aria-rowcount')} colcount=${grid?.getAttribute('aria-colcount')} label=${grid?.getAttribute('aria-label')}`);
    document.querySelectorAll('.ssg-col-group-cell').forEach((el) => {
      const p = el.closest('[role="row"]');
      out.push(`${el.getAttribute('data-ssg-col-group')} parentRow ri=${p?.getAttribute('aria-rowindex')} cls=${p?.className}`);
      el.querySelectorAll('button, [data-ssg-tooltip], [aria-label], [title]').forEach((b) => out.push(`   ${b.tagName} aria-label=${b.getAttribute('aria-label')} tooltip=${b.getAttribute('data-ssg-tooltip')} title=${b.getAttribute('title')} expanded=${b.getAttribute('aria-expanded')} tabindex=${b.getAttribute('tabindex')} cls=${b.className}`));
    });
    return out;
  });
  console.log(info.join('\n'));
  await browser.close();
})();
