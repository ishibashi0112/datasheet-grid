const L = require('./lib.cjs');
(async () => {
  for (const url of ['/', '/stage1']) {
    const { browser, page } = await L.open(url);
    await page.evaluate(() => { window.__kd = []; window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h' || e.key.toLowerCase() === 'f') setTimeout(() => window.__kd.push(`${e.ctrlKey ? 'Ctrl+' : ''}${e.key}@${(document.activeElement.getAttribute('aria-label') || document.activeElement.placeholder || document.activeElement.className).slice(0, 25)} prevented=${e.defaultPrevented}`)); }, false); });
    await page.focus('input[placeholder="Filter all columns"]');
    await page.keyboard.press('Control+h');
    await page.waitForTimeout(200);
    const barFromFilter = !!(await L.findState(page));
    await (await L.cellLocator(page, 'INQ-00001', 'subject')).click();
    await page.keyboard.press('Control+h');
    await page.waitForTimeout(200);
    const barFromGrid = await L.findState(page);
    // editor open: F2 then Ctrl+H
    await page.keyboard.press('Escape');
    await (await L.cellLocator(page, 'INQ-00001', 'subject')).click();
    await page.keyboard.press('F2');
    await page.waitForTimeout(200);
    await page.keyboard.press('Control+h');
    await page.waitForTimeout(200);
    const barFromEditor = !!(await L.findState(page));
    console.log(url, { barFromFilter, barFromGrid: barFromGrid && barFromGrid.replaceOpen, barFromEditor }, await page.evaluate(() => window.__kd));
    await browser.close();
  }
})();
