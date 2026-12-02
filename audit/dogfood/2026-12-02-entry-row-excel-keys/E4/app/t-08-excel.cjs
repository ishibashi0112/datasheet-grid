const { open, changes, active, rowsLen, lastRows, focusInfo, SHOTS } = require('./t-common.cjs');
const MOD = process.argv[2] || 'Control';
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const rowsAt = (idx) => page.evaluate((idx) => idx.map((i) => window.__e4.rows()[i]), idx);
  const sel = () => page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection()));
  const summary = async (l) => { const c = await changes(page); console.log(l.padEnd(28), `rows=${await rowsLen(page)} upd=${c.rowCount}/${c.cellCount} added=${c.addedCount} removed=${c.removedCount} canUndo=${await page.evaluate(() => window.__e4.grid().canUndo())}`); return c; };
  // 1) Ctrl+; on 行 3 の日付
  await page.locator('.ssg-body-row[aria-rowindex="4"] .ssg-body-cell').nth(0).click();
  await k.press(`${MOD}+;`);
  console.log('today ->', (await rowsAt([2]))[0].date);
  await summary('after Ctrl+;');
  // Ctrl+; 範囲(行 4〜6 の日付 + 社員)
  await k.press('ArrowDown'); await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowRight');
  await k.press(`${MOD}+;`);
  console.log('range today ->', JSON.stringify((await rowsAt([3, 4, 5])).map((r) => [r.date, r.employee])));
  await summary('after Ctrl+; range');
  // 2) Ctrl+D 社員: 行 10〜13 の社員
  await page.locator('.ssg-body-row[aria-rowindex="11"] .ssg-body-cell').nth(1).click();
  await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown');
  await k.press(`${MOD}+d`);
  console.log('fillDown ->', JSON.stringify((await rowsAt([9, 10, 11, 12])).map((r) => r.employee)), 'sel', await sel());
  await summary('after Ctrl+D');
  // 1 行だけ: 行 15 の社員(上の行を写す)
  await page.locator('.ssg-body-row[aria-rowindex="16"] .ssg-body-cell').nth(1).click();
  await k.press(`${MOD}+d`);
  console.log('fillDown 1 ->', JSON.stringify((await rowsAt([13, 14])).map((r) => r.employee)));
  await summary('after Ctrl+D 1row');
  // 3) Shift+Space → Ctrl+X → 別の行で Ctrl+V
  await page.locator('.ssg-body-row[aria-rowindex="3"] .ssg-body-cell').nth(2).click(); // 行 2 の出勤
  await k.press('Shift+Space');
  console.log('Shift+Space sel', await sel());
  await page.screenshot({ path: SHOTS + `08a-shift-space-${MOD}.png` });
  const before2 = (await rowsAt([1]))[0];
  await k.press(`${MOD}+x`);
  await page.waitForTimeout(100);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('clip', JSON.stringify(clip));
  await page.screenshot({ path: SHOTS + `08b-cut-${MOD}.png` });
  await page.locator('.ssg-body-row[aria-rowindex="9"] .ssg-body-cell').nth(0).click(); // 行 8 の日付
  await k.press(`${MOD}+v`);
  await page.waitForTimeout(150);
  const [r2, r8] = await rowsAt([1, 7]);
  console.log('src row2', JSON.stringify(r2));
  console.log('dst row8', JSON.stringify(r8), 'expect', JSON.stringify({ ...before2, id: r8.id }));
  await summary('after cut+paste');
  await page.screenshot({ path: SHOTS + `08c-pasted-${MOD}.png` });
  await k.press(`${MOD}+z`);
  await page.waitForTimeout(100);
  const [u2, u8] = await rowsAt([1, 7]);
  console.log('undo src', JSON.stringify(u2) === JSON.stringify(before2), 'dst', JSON.stringify(u8));
  await summary('after undo');
  // 4) Ctrl+Enter 一括入力: 行 20〜24 の出勤
  await page.locator('.ssg-body-row[aria-rowindex="21"] .ssg-body-cell').nth(2).click();
  for (let i = 0; i < 4; i++) await k.press('Shift+ArrowDown');
  await k.type('09:00');
  await k.press(`${MOD}+Enter`);
  await page.waitForTimeout(100);
  console.log('fillSelection ->', JSON.stringify((await rowsAt([19, 20, 21, 22, 23, 24])).map((r) => r.clockIn)), 'act', JSON.stringify(await active(page)), 'sel', await sel());
  await summary('after Ctrl+Enter');
  // 5) Ctrl+Space 列を選ぶ
  await k.press(`Control+Space`);
  console.log('Ctrl+Space sel', await sel());
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
