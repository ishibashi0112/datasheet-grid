const { openMin } = require('./min-lib.cjs');
(async () => {
  const { browser, page } = await openMin('n=5', { deviceScaleFactor: 2 });
  await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
  const r = await page.evaluate(() => {
    const hdr = document.querySelector('.ssg-row-header-cell--new');
    const span = hdr.querySelector('span');
    return { accent: getComputedStyle(document.querySelector('.ssg-root')).getPropertyValue('--ssg-accent').trim(), markColor: getComputedStyle(span).color, hdrColor: getComputedStyle(hdr).color };
  });
  console.log(JSON.stringify(r));
  // 該当の CSS ルールを style.css から探す
  const css = require('fs').readFileSync(require.resolve('@ishibashi0112/spreadsheet-grid/style.css', { paths: [process.cwd()] }), 'utf8');
  const m = css.match(/[^}]*row-header-cell--new[^{]*\{[^}]*\}/g);
  console.log((m || []).join('\n'));
  await page.keyboard.type('X'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  const g = await page.locator('.ssg-body-row--new').first().boundingBox();
  await page.screenshot({ path: require('path').resolve(__dirname, '../../shots/r-min-newrow-marks.png'), clip: { x: g.x, y: g.y - 40, width: 400, height: 80 } });
  await browser.close();
})();
