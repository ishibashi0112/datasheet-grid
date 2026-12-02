const { open, sleep, frames } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] || 'http://localhost:5643/?rows=40');
  await page.evaluate(() => window.__e3.grid().focusNewRow()); await frames(page, 3); await sleep(200);
  const info = async () => page.evaluate(() => {
    const hdr = document.querySelector('.ssg-row-header-cell--new');
    const mark = hdr && (hdr.querySelector('*') || hdr);
    const cellEl = document.querySelector('[data-ssg-new-row] .ssg-body-cell:not(.ssg-body-cell--readonly)') || document.querySelector('[data-ssg-new-row] .ssg-body-cell');
    const ph = document.querySelector('.ssg-new-row-placeholder');
    const root = document.querySelector('.ssg-root');
    const cs = (e, p) => e ? getComputedStyle(e)[p] : null;
    return {
      hdrHtml: hdr && hdr.outerHTML.slice(0, 400),
      hdrColor: cs(hdr, 'color'), markColor: cs(mark, 'color'), markFont: cs(mark, 'fontSize'),
      accent: root && getComputedStyle(root).getPropertyValue('--ssg-accent'),
      cellBg: cs(cellEl, 'backgroundColor'), normalCellBg: cs(document.querySelector('.ssg-body-row[data-row-index="0"] .ssg-body-cell'), 'backgroundColor'),
      phColor: cs(ph, 'color'), readonlyText: root && getComputedStyle(root).getPropertyValue('--ssg-readonly-text'),
    };
  });
  console.log(JSON.stringify(await info(), null, 1));
  await page.keyboard.type('x'); await page.keyboard.press('Tab'); await frames(page, 3); await sleep(200);
  console.log('draft', JSON.stringify(await info(), null, 1));
  await browser.close();
})();
