const { open, shot, BASE, interesting } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
(async () => {
  // 1) auto drift
  {
    const { browser, page, logs } = await open();
    await page.goto(BASE + '/repro/auto-drift');
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'ページ 5', exact: true }).click();
    await page.waitForTimeout(300);
    const slider = page.getByTestId('h');
    // drag slider: 600 -> 450 -> 600 using keyboard (each arrow = 1px)
    await slider.focus();
    for (let i = 0; i < 150; i += 10) { for (let j = 0; j < 10; j++) await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(40); }
    for (let i = 0; i < 150; i += 10) { for (let j = 0; j < 10; j++) await page.keyboard.press('ArrowRight'); await page.waitForTimeout(40); }
    await page.waitForTimeout(500);
    log('auto-drift height', await page.getByTestId('hv').textContent());
    log((await page.getByTestId('log').textContent()).split('\n').join(' ; '));
    const c = interesting(logs); if (c.length) log(c.join('\n'));
    await browser.close();
  }
  // 2) loading edit
  {
    const { browser, page, logs } = await open();
    await page.goto(BASE + '/repro/loading-edit');
    await page.waitForTimeout(1500);
    const cell = page.locator('[role=row][data-row-key="1"] [data-ssg-col-key="name"]');
    await cell.dblclick();
    await page.keyboard.press('Control+a');
    await page.keyboard.type('new name');
    await page.getByTestId('bg').click(); // does not take focus (preventDefault on mousedown)
    await page.waitForTimeout(200);
    const ed = await page.evaluate(() => document.activeElement?.tagName + ':' + document.activeElement?.value);
    await page.keyboard.type(' typed during loading');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    log('loading-edit editor before Enter', ed, '| rows after Enter:', JSON.stringify(await page.getByTestId('rows').textContent()));
    await page.waitForTimeout(1600);
    log('loading-edit after loading ends:', JSON.stringify(await page.getByTestId('rows').textContent()));
    const c = interesting(logs); if (c.length) log(c.join('\n'));
    await browser.close();
  }
  // 3) filter pagechange (needs search box: filtering shows top bar search?)
  {
    const { browser, page, logs } = await open();
    await page.goto(BASE + '/repro/filter-pagechange');
    await page.waitForTimeout(1500);
    const search = page.locator('.ssg-root input[type="search"], .ssg-root input').first();
    await search.click();
    await page.keyboard.type('bolt');
    await page.waitForTimeout(1000);
    log('filter-pagechange:', await page.getByTestId('last').textContent(), '| actual', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-pager-range')?.textContent)));
    const c = interesting(logs); if (c.length) log(c.join('\n'));
    await browser.close();
  }
})();
