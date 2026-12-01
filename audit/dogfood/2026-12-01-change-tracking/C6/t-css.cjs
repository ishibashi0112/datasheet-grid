const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.goto('http://localhost:5626/?n=2000');
  await page.waitForSelector('.ssg-body-cell');
  const r = await page.evaluate(() => {
    const cell = document.querySelector('.ssg-body-cell');
    const root = document.querySelector('.ssg-root');
    const cs = getComputedStyle(cell), rs = getComputedStyle(root);
    // which rule sets font-size on body cell?
    const sheets = [...document.styleSheets];
    const layers = [];
    for (const s of sheets) { try { for (const r of s.cssRules) { if (r.constructor.name === 'CSSLayerStatementRule') layers.push(r.cssText); } } catch {} }
    return { cellFont: cs.fontSize, cellFamily: cs.fontFamily, rootFont: rs.fontSize, rootLine: rs.lineHeight, bodyFont: getComputedStyle(document.body).fontSize, layers, sheetCount: sheets.length };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
