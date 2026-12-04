const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('/', { mobile: true, viewport: { width: 390, height: 844 } });
  await page.tap('[data-testid="btn-replace"]');
  await page.waitForSelector(L.F.repl);
  const r = await page.evaluate(() => {
    const out = [];
    const probe = (el, name) => {
      const b = el.getBoundingClientRect();
      const pts = { center: [b.x + b.width / 2, b.y + b.height / 2], above4: [b.x + b.width / 2, b.y - 4], below4: [b.x + b.width / 2, b.bottom + 4], left3: [b.x - 3, b.y + b.height / 2] };
      const res = {};
      for (const [k, [x, y]] of Object.entries(pts)) { const hit = document.elementFromPoint(x, y); res[k] = hit === el || el.contains(hit) ? 'Y' : (hit?.className || hit?.tagName || '').toString().slice(0, 22); }
      const after = getComputedStyle(el, '::after'); const before = getComputedStyle(el, '::before');
      out.push({ name, w: Math.round(b.width), h: Math.round(b.height), res, after: after.content !== 'none' ? `${after.position} inset ${after.inset}` : '-', before: before.content !== 'none' ? `${before.position} inset ${before.inset}` : '-' });
    };
    const bar = document.querySelector('.ssg-find-bar');
    probe(bar.querySelector('.ssg-find-bar-toggle'), 'toggle');
    for (const b of bar.querySelectorAll('.ssg-find-bar-btn:not(.ssg-find-bar-toggle)')) probe(b, b.getAttribute('aria-label'));
    for (const b of bar.querySelectorAll('.ssg-find-bar-text-btn')) probe(b, b.textContent);
    probe(bar.querySelector('.ssg-find-bar-check'), 'label In selection');
    return out;
  });
  for (const x of r) console.log(JSON.stringify(x));
  await browser.close();
})();
