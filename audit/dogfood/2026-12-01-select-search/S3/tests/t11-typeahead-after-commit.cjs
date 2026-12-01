const { launch, BASE, shot, cellOf, rowOf, changeCount, popoverInfo, probe } = require('./lib.cjs');
const log = (...a) => console.log(...a);
const activeCell = (page) => page.evaluate(() => {
  const a = document.querySelector('.ssg-body-cell[aria-selected="true"]');
  return a ? a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey : null;
});
async function fresh() {
  const ctx = await launch();
  await ctx.page.goto(BASE + '/employees');
  await ctx.page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await ctx.page.waitForTimeout(800);
  return ctx;
}
(async () => {
  // case 1: Tab then wait
  {
    const { browser, page } = await fresh();
    await cellOf(page, 'E00010', 'managerId').click();
    await page.keyboard.type('kato', { delay: 80 });
    await page.keyboard.press('Tab');
    await page.waitForTimeout(1200);
    const r = await rowOf(page, 'E00010');
    log('case1 Tab+wait', r?.managerId, r?.managerName, 'active', await activeCell(page), 'popover', (await popoverInfo(page)).open);
    await browser.close();
  }
  // case 2: Tab then type next column at human speed
  {
    const { browser, page } = await fresh();
    await cellOf(page, 'E00010', 'managerId').click();
    await page.keyboard.type('kato', { delay: 80 });
    await page.keyboard.press('Tab');
    await page.keyboard.type('Lead', { delay: 80 });
    await page.waitForTimeout(100);
    const pi = await popoverInfo(page);
    log('case2 right after typing', 'input', pi.inputValue, 'active', await activeCell(page));
    await page.screenshot({ path: shot('11-case2.png'), clip: { x: 450, y: 450, width: 700, height: 300 } });
    await page.waitForTimeout(1200);
    const r = await rowOf(page, 'E00010');
    log('case2 after wait', 'row', r?.managerId, r?.managerName, r?.title, 'input', (await popoverInfo(page)).inputValue, 'active', await activeCell(page));
    await browser.close();
  }
  // case 3: Enter then type next row at human speed
  {
    const { browser, page } = await fresh();
    await cellOf(page, 'E00010', 'managerId').click();
    await page.keyboard.type('kato', { delay: 80 });
    await page.keyboard.press('Enter');
    await page.keyboard.type('mori', { delay: 80 });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    const r10 = await rowOf(page, 'E00010');
    const r11 = await rowOf(page, 'E00011');
    log('case3', 'E00010', r10?.managerName, 'E00011', r11?.managerName, 'input', (await popoverInfo(page)).inputValue, 'active', await activeCell(page));
    await browser.close();
  }
  // case 4: same flow on static search column (department) for comparison
  {
    const { browser, page } = await fresh();
    await cellOf(page, 'E00010', 'department').click();
    await page.keyboard.type('sal', { delay: 80 });
    await page.keyboard.press('Tab');
    await page.keyboard.type('kato', { delay: 80 });
    await page.waitForTimeout(1200);
    const r = await rowOf(page, 'E00010');
    log('case4 static', r?.department, 'active', await activeCell(page), 'input', (await popoverInfo(page)).inputValue);
    await browser.close();
  }
  // case 5: Tab during loading, then a single key 150ms later
  {
    const { browser, page } = await fresh();
    await cellOf(page, 'E00010', 'managerId').click();
    await page.keyboard.type('kato', { delay: 80 });
    await page.keyboard.press('Tab');
    await page.waitForTimeout(150);
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1200);
    const r = await rowOf(page, 'E00010');
    log('case5 Tab then ArrowRight', r?.managerName, 'active', await activeCell(page), 'popover', (await popoverInfo(page)).open, (await popoverInfo(page)).inputValue);
    await browser.close();
  }
})();
