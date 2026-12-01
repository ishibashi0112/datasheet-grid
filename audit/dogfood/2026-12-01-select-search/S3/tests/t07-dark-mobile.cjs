const { launch, BASE, shot, cellOf, rowOf, popoverInfo } = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  // dark
  {
    const { browser, page, logs } = await launch({ colorScheme: 'dark' });
    await page.goto(BASE + '/employees');
    await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
    await page.waitForTimeout(800);
    log('html class', await page.evaluate(() => document.documentElement.className));
    await cellOf(page, 'E00003', 'department').click();
    await page.keyboard.type('eng', { delay: 40 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: shot('07-dark-dept.png'), clip: { x: 300, y: 150, width: 700, height: 450 } });
    const colors = await page.evaluate(() => {
      const pop = document.querySelector('.ssg-select-editor-popover');
      const hl = document.querySelector('.ssg-select-editor-option--highlighted');
      const mark = document.querySelector('.ssg-select-editor-match');
      const desc = document.querySelector('.ssg-select-editor-option-description');
      const input = document.querySelector('.ssg-cell-editor input');
      const cs = (el) => el ? (({ color, backgroundColor, borderColor, fontWeight }) => ({ color, backgroundColor, borderColor, fontWeight }))(getComputedStyle(el)) : null;
      return { pop: cs(pop), hl: cs(hl), mark: cs(mark), desc: cs(desc), input: cs(input) };
    });
    log('dark colors', JSON.stringify(colors));
    await page.keyboard.press('Escape');
    await cellOf(page, 'E00030', 'managerId').dblclick();
    await page.waitForTimeout(80);
    await page.screenshot({ path: shot('07-dark-loading.png'), clip: { x: 500, y: 450, width: 600, height: 200 } });
    await page.waitForTimeout(900);
    await page.keyboard.type('ito', { delay: 40 });
    await page.waitForTimeout(100);
    await page.screenshot({ path: shot('07-dark-refetching.png'), clip: { x: 500, y: 450, width: 600, height: 350 } });
    await page.waitForTimeout(900);
    await page.screenshot({ path: shot('07-dark-manager.png'), clip: { x: 500, y: 450, width: 600, height: 350 } });
    await page.keyboard.press('Escape');
    // toggle to light by the button and back with editor closed
    await page.locator('[data-testid=theme-toggle]').click();
    await page.waitForTimeout(300);
    log('html class after toggle', await page.evaluate(() => document.documentElement.className));
    await cellOf(page, 'E00005', 'office').dblclick();
    await page.waitForTimeout(200);
    await page.screenshot({ path: shot('07-light-office.png'), clip: { x: 700, y: 250, width: 600, height: 400 } });
    await page.keyboard.press('Escape');
    await browser.close();
    logs.filter((l) => !/DevTools|HMR/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
  }
  // 390px mobile
  {
    const { browser, page, logs } = await launch({ viewport: { width: 390, height: 844 }, context: { isMobile: true, hasTouch: true } });
    await page.goto(BASE + '/employees');
    await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: shot('07-m-initial.png') });
    // scroll grid horizontally to Department column via keyboard: tap a Kana cell then ArrowRight
    const kana = cellOf(page, 'E00003', 'kana');
    await kana.tap();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const info = await popoverInfo(page);
    log('mobile dept popover rect', JSON.stringify(info.rect), 'vw', await page.evaluate(() => [innerWidth, document.documentElement.clientWidth, document.documentElement.scrollWidth]));
    await page.screenshot({ path: shot('07-m-dept.png') });
    await page.keyboard.press('Escape');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1200);
    const info2 = await popoverInfo(page);
    log('mobile manager popover rect', JSON.stringify(info2.rect), 'opts', info2.optionCount);
    const optH = await page.evaluate(() => document.querySelector('[role=option]')?.getBoundingClientRect().height);
    log('mobile option height', optH);
    await page.screenshot({ path: shot('07-m-manager.png') });
    // tap an option
    const opt = page.locator('.ssg-select-editor-popover [role=option]').nth(2);
    const txt = await opt.textContent();
    await opt.tap();
    await page.waitForTimeout(300);
    log('tapped', txt, '->', JSON.stringify((await rowOf(page, 'E00003'))?.managerName));
    await browser.close();
    logs.filter((l) => !/DevTools|HMR/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
  }
})();
