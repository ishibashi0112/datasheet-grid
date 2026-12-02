const { open } = require('./lib.cjs');
const { addLine } = require('./flowlib.cjs');
(async () => {
  const { browser, page } = await open('?rows=30');
  await addLine(page, 'a-1', '追加', 1);
  await page.click('#btn-add'); await page.keyboard.type('d-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(150);
  const r = await page.evaluate(() => {
    const grid = document.querySelector('[role=grid]');
    const rowInfo = (sel) => { const row = document.querySelector(sel); if (!row) return null; const h = row.querySelector('[role=rowheader]'); return { rowindex: row.getAttribute('aria-rowindex'), selected: row.getAttribute('aria-selected'), hdrLabel: h?.getAttribute('aria-label'), hdrDesc: h?.getAttribute('aria-description') || (h?.getAttribute('aria-describedby') && document.getElementById(h.getAttribute('aria-describedby'))?.textContent), hdrText: h?.textContent.trim(), hdrHtml: h?.outerHTML.slice(0, 300) }; };
    return { rowcount: grid?.getAttribute('aria-rowcount'), newRow: rowInfo('.ssg-body-row--new[data-pane=left]'), added: rowInfo('.ssg-body-row--added[data-pane=left]') };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
