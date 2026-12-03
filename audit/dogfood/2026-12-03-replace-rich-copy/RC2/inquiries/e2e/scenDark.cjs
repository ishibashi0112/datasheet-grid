const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/', { colorScheme: 'dark', dsf: 1 });
  console.log('html class', await page.evaluate(() => document.documentElement.className));
  // edit one cell to show unsaved mark
  await (await L.cellLocator(page, 'INQ-00002', 'customer')).click();
  await (await L.cellLocator(page, 'INQ-00012', 'customer')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  await page.click(L.F.check);
  await page.fill(L.F.query, 'K.K.');
  await L.waitCount(page);
  await page.fill(L.F.repl, 'Co., Ltd.');
  await (await L.btn(page, 'Replace')).click();
  await page.waitForTimeout(500);
  await L.shot(page, 'dark-desktop.png', { clip: { x: 0, y: 0, width: 1400, height: 560 } });
  const colors = await page.evaluate(() => {
    const cs = (s, p = 'backgroundColor') => { const e = document.querySelector(s); return e ? getComputedStyle(e)[p] : null; };
    return {
      bar: cs('.ssg-find-bar'), barText: cs('.ssg-find-bar', 'color'), input: cs('.ssg-find-bar-input'), inputText: cs('.ssg-find-bar-input', 'color'),
      btn: cs('.ssg-find-bar-text-btn'), btnText: cs('.ssg-find-bar-text-btn', 'color'), msg: cs('.ssg-find-bar-message', 'color'),
      scope: cs('.ssg-find-scope-overlay'), mark: cs('.ssg-find-mark'), markText: cs('.ssg-find-mark', 'color'), cur: cs('.ssg-find-mark--current'), curText: cs('.ssg-find-mark--current', 'color'),
      cell: cs('.ssg-body-cell'), cellText: cs('.ssg-body-cell', 'color'),
    };
  });
  console.log(colors);
  console.log('LOGS\n' + logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
