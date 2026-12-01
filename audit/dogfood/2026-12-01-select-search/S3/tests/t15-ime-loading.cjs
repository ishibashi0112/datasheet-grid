const { launch, BASE, shot, cellOf, rowOf, changeCount, popoverInfo, probe } = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(800);
  const cdp = await page.context().newCDPSession(page);
  // IME in manager
  await cellOf(page, 'E00024', 'managerId').dblclick();
  await page.waitForTimeout(800);
  await page.evaluate(() => { globalThis.__s3probe.loadCalls = []; globalThis.__s3probe.aborts = 0; });
  for (const t of ['s', 'さ', 'さと', 'さとう']) {
    await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length });
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(400);
  log('during composition loadCalls', JSON.stringify((await probe(page)).loadCalls.map((c) => c.query)));
  await cdp.send('Input.insertText', { text: 'さとう' });
  await page.waitForTimeout(900);
  const pi = await popoverInfo(page);
  log('after commit loadCalls', JSON.stringify((await probe(page)).loadCalls.map((c) => c.query)), 'opts', pi.optionCount, pi.options.slice(0, 2).map((o) => o.text + (o.hl ? '*' : '')).join(' | '));
  await page.screenshot({ path: shot('15-ime-manager.png'), clip: { x: 450, y: 600, width: 600, height: 300 } });
  // Enter during composition shouldn't commit
  await cdp.send('Input.imeSetComposition', { text: 'た', selectionStart: 1, selectionEnd: 1 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('Enter during composition: editor open?', (await popoverInfo(page)).open, 'input', (await popoverInfo(page)).inputValue);
  await cdp.send('Input.insertText', { text: '' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  log('after Escape open?', (await popoverInfo(page)).open);
  // Escape during loading -> abort & no write
  await page.locator('[data-testid=slow-toggle]').check();
  await page.evaluate(() => { globalThis.__s3probe.loadCalls = []; globalThis.__s3probe.aborts = 0; });
  const c0 = await changeCount(page);
  await cellOf(page, 'E00025', 'managerId').click();
  await page.keyboard.type('kato', { delay: 40 });
  await page.keyboard.press('Enter'); // pending commit
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2500);
  log('Enter then Escape during loading: changes+', (await changeCount(page)) - c0, 'aborts', (await probe(page)).aborts, 'calls', JSON.stringify((await probe(page)).loadCalls.map((c) => c.query)));
  // click other cell during loading after Enter
  await cellOf(page, 'E00026', 'managerId').click();
  await page.keyboard.type('kato', { delay: 40 });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await cellOf(page, 'E00028', 'email').click();
  await page.waitForTimeout(2500);
  log('Enter then click other cell during loading: changes+', (await changeCount(page)) - c0, 'aborts', (await probe(page)).aborts, 'E00026', (await rowOf(page, 'E00026'))?.managerName);
  // Tab pending then click outside grid
  await cellOf(page, 'E00027', 'managerId').click();
  await page.keyboard.type('kato', { delay: 40 });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  await page.locator('[data-testid=outside-input]').click();
  await page.waitForTimeout(2500);
  log('Tab then click outside during loading: changes+', (await changeCount(page)) - c0, 'E00027', (await rowOf(page, 'E00027'))?.managerName, 'focus', await page.evaluate(() => document.activeElement?.dataset?.testid));
  await browser.close();
  logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => log('LOG', l.type, l.text.slice(0, 300)));
})();
