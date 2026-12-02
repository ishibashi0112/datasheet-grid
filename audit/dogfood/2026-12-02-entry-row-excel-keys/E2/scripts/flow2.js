const { open, reset, SHOTS, printLogs, state, cell, NEW } = require('./lib');
const brief = (s) => ({ rowsLen: s.rowsLen, last: s.last.at(-1) && { id: s.last.at(-1).id.slice(0, 8), date: s.last.at(-1).date, description: s.last.at(-1).description, amount: s.last.at(-1).amount }, added: s.changes.addedCount, removed: s.changes.removedCount, cellCount: s.changes.cellCount, newRow: s.newRow, bar: s.bar, active: s.active && { row: s.active.row?.slice(0, 8), col: s.active.col }, focus: s.focus });
const log = async (page, label) => console.log(label.padEnd(44), JSON.stringify(brief(await state(page))), 'createRow calls=', await page.evaluate(() => window.__createCount ?? 0));
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({});
  const k = page.keyboard;
  await log(page, '0 start');
  // A) open/close without writing: should not consume createRow more than once
  await page.click('[data-testid=add]');
  await k.press('F2');
  await k.press('Escape');
  await k.press('F2');
  await k.press('Escape');
  await log(page, 'A F2/Esc x2 (no write)');
  // B) Enter commit
  await k.press('ArrowRight'); await k.press('ArrowRight'); // -> description
  await k.type('Parking at 大阪物産');
  await k.press('Enter');
  await page.waitForTimeout(150);
  await log(page, 'B Enter commit');
  await page.screenshot({ path: `${SHOTS}/f2-B-enter.png` });
  // C) draft then click another (existing) row
  await k.type('Coffee with 佐藤様');
  await k.press('Tab');
  await k.type('480');
  await k.press('Tab');
  await log(page, 'C draft before clicking another row');
  await cell(page, 'exp-00999', 'memo').click();
  await page.waitForTimeout(150);
  await log(page, 'C after clicking another row');
  // D) draft then click outside grid (title)
  await page.click('[data-testid=add]');
  await k.press('ArrowRight'); await k.press('ArrowRight');
  await k.type('Bento for team');
  await k.press('Tab');
  await log(page, 'D draft (editor closed, on amount)');
  await page.click('h1');
  await page.waitForTimeout(150);
  await log(page, 'D after clicking outside (h1)');
  // E) Escape discards draft
  await page.click('[data-testid=add]');
  await k.press('ArrowRight'); await k.press('ArrowRight');
  await k.type('Should be discarded');
  await k.press('Tab');
  await log(page, 'E draft');
  await k.press('Escape');
  await page.waitForTimeout(100);
  await log(page, 'E after Escape (not editing)');
  await page.screenshot({ path: `${SHOTS}/f2-E-escape.png` });
  // reuse of createRow after discard?
  await k.press('F2'); await k.press('Escape');
  await log(page, 'E F2/Esc after discard');
  // F) draft then click Save button directly
  await page.click('[data-testid=add]');
  await k.press('ArrowRight'); await k.press('ArrowRight');
  await k.type('Draft then save');
  await k.press('Tab');
  await k.type('1500');
  await log(page, 'F editing amount in draft');
  await page.click('[data-testid=save]');
  await page.waitForTimeout(100);
  await log(page, 'F right after clicking Save');
  const payload = await page.evaluate(() => window.__lastPayload);
  console.log('payload insert:', payload && payload.insert.map((r) => [r.description, r.amount, r.date, r.category]));
  await page.waitForTimeout(2500);
  await log(page, 'F after save + refresh');
  console.log('status:', await page.textContent('[data-testid=status]'));
  await page.screenshot({ path: `${SHOTS}/f2-F-saved.png` });
  printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR'));
  await browser.close();
})();
