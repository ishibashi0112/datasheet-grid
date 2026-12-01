const { open, gotoRoster, cell } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, menuItems } = mk(out);
async function edit(page, rk, ck, text) {
  await (await cell(page, rk, ck)).click();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}
(async () => {
  {
    const { browser, page, logs } = await open({ dsf: 2 });
    await gotoRoster(page);
    await edit(page, 'E00002', 'nameEn', 'Misaki N.');
    await edit(page, 'E00003', 'nameEn', 'Yuma M.');
    await (await cell(page, 'E00004', 'name')).click();
    await page.keyboard.press('Delete'); // invalid + unsaved
    await (await cell(page, 'E00005', 'nameEn')).click();
    await page.keyboard.down('Shift');
    await (await cell(page, 'E00003', 'email')).click();
    await page.keyboard.up('Shift');
    await page.mouse.move(900, 150);
    await page.waitForTimeout(300);
    await page.screenshot({ path: '../shots/40-light-marks@2x.png', clip: { x: 16, y: 245, width: 700, height: 230 } });
    // ダーク
    await page.click('#theme-toggle');
    await page.waitForTimeout(500);
    await page.screenshot({ path: '../shots/41-dark-marks@2x.png', clip: { x: 16, y: 245, width: 700, height: 230 } });
    await (await cell(page, 'E00002', 'nameEn')).hover();
    await page.waitForTimeout(900);
    await page.screenshot({ path: '../shots/42-dark-tooltip.png', clip: { x: 16, y: 245, width: 700, height: 230 } });
    await (await cell(page, 'E00003', 'nameEn')).click({ button: 'right' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: '../shots/43-dark-context.png', clip: { x: 16, y: 245, width: 800, height: 330 } });
    await page.keyboard.press('Escape');
    await page.screenshot({ path: '../shots/44-dark-bar.png', clip: { x: 0, y: 840, width: 1400, height: 60 } });
    const colors = await page.evaluate(() => {
      const m = document.querySelector('.ssg-unsaved-mark');
      const rh = document.querySelector('.ssg-row-header-cell--unsaved');
      return { tri: m && getComputedStyle(m).borderTopColor, dot: rh && getComputedStyle(rh, '::before').backgroundColor, accent: getComputedStyle(document.querySelector('.ssg-root')).getPropertyValue('--ssg-unsaved-indicator'), cellBg: getComputedStyle(document.querySelector('.ssg-body-cell')).backgroundColor };
    });
    log('dark colors', colors);
    log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
    await browser.close();
  }
  {
    const { browser, page, logs } = await open({ viewport: { width: 390, height: 844 }, dsf: 1, context: { isMobile: false } });
    await gotoRoster(page);
    await edit(page, 'E00002', 'nameEn', 'Misaki N.');
    await edit(page, 'E00003', 'salary', '1');
    await page.waitForTimeout(300);
    await page.screenshot({ path: '../shots/45-390.png', fullPage: false });
    const bar = await page.evaluate(() => {
      const chip = document.querySelector('.ssg-bar-chip--unsaved');
      const r = chip && chip.getBoundingClientRect();
      const bb = chip && chip.parentElement.getBoundingClientRect();
      return { text: chip && chip.textContent, rect: r && [r.x, r.y, r.width, r.height], parent: bb && [bb.x, bb.y, bb.width, bb.height], docW: document.documentElement.scrollWidth, overflow: chip && (chip.scrollWidth > chip.clientWidth) };
    });
    log('390 bar', bar);
    log('LOGS390', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
    await browser.close();
  }
  require('fs').writeFileSync('../out-t8.txt', out.join('\n'));
})();
