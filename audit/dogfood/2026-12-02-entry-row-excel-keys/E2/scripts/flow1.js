// Desktop: add rows through the new row in various ways, check getChanges after each.
const { open, reset, SHOTS, printLogs, state, cell, NEW } = require('./lib');
const log = (label, s) => console.log(`\n## ${label}\n` + JSON.stringify(s, null, 1).slice(0, 3000));
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({});
  const k = page.keyboard;
  // 1) focusNewRow then type a date, Tab through, last column Tab
  await page.click('[data-testid=add]');
  await page.waitForTimeout(200);
  await k.type('2026-11-28');
  log('typed date (editing)', await state(page));
  await page.screenshot({ path: `${SHOTS}/f1-01-typing-date.png` });
  await k.press('Tab');
  log('after Tab from date', await state(page));
  await page.screenshot({ path: `${SHOTS}/f1-02-draft.png` });
  await k.type('t'); // select typeahead
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${SHOTS}/f1-03-select-open.png` });
  await k.press('Tab');
  await k.type('Taxi to 鈴木商店 ');
  await k.press('Tab');
  await k.type('3200');
  await k.press('Tab');
  await k.press('Tab'); // skip tax
  await k.press('Space'); // receipt toggle
  await k.press('Tab');
  await k.press('F2');
  await k.type('立替 by 山田');
  log('editing memo', await state(page));
  await k.press('Tab'); // -> No. (read-only)? or commit?
  log('after Tab from memo', await state(page));
  await page.screenshot({ path: `${SHOTS}/f1-04-after-memo-tab.png` });
  await k.press('Tab');
  log('after Tab from No. (last col)', await state(page));
  await page.screenshot({ path: `${SHOTS}/f1-05-added.png` });
  printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR'));
  await browser.close();
})();
