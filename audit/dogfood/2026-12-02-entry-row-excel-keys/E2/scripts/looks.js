const { open, reset, SHOTS, state, addExpense } = require('./lib');
(async () => {
  await reset('never');
  for (const cs of ['light', 'dark']) {
    const { browser, page, logs } = await open({ colorScheme: cs, scale: 2 });
    const k = page.keyboard;
    console.log(cs, 'createRow calls after load', await page.evaluate(() => window.__createCount ?? 0));
    await page.click('[data-testid=add]');
    console.log(cs, 'createRow calls after focusNewRow', await page.evaluate(() => window.__createCount ?? 0));
    await addExpense(page, { date: '2026-11-30', cat: 't', desc: 'Taxi', amount: 900 });
    await page.click('h1');
    await page.waitForTimeout(800);
    const b = await page.locator('[data-ssg-new-row][data-pane=left]').boundingBox();
    await page.screenshot({ path: `${SHOTS}/looks-${cs}-empty.png`, clip: { x: 0, y: b.y - 80, width: 700, height: 130 } });
    const colors = await page.evaluate(() => {
      const cell = document.querySelector('[data-ssg-new-row][data-pane=center] [data-ssg-col-key=description]');
      const ph = document.querySelector('.ssg-new-row-placeholder');
      const hdr = document.querySelector('.ssg-row-header-cell--new');
      const norm = document.querySelector('[role=row][data-row-key="exp-00999"] [data-ssg-col-key=description]');
      const added = document.querySelector('.ssg-row-header-cell--added');
      return { newCellBg: getComputedStyle(cell).backgroundColor, normalBg: getComputedStyle(norm).backgroundColor, placeholder: ph && getComputedStyle(ph).color, header: hdr && getComputedStyle(hdr).color, addedHdr: added && [getComputedStyle(added).boxShadow, getComputedStyle(added, '::before').backgroundColor, getComputedStyle(added, '::before').width] };
    });
    console.log(cs, JSON.stringify(colors));
    await browser.close();
  }
})();
