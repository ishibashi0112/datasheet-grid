// Same as s8b with CPU throttling, first open in a fresh page, and via the menu item
const L = require('./lib');
(async () => {
  const rate = Number(process.env.RATE || 4);
  const { browser, page, context } = await L.launch({});
  const cdp = await context.newCDPSession(page);
  await L.gotoGrid(page, '/orders?fail=0');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const before = await L.rows(page);
  const typeFast = async (s, gap) => { for (const ch of s) { await page.keyboard.press(ch); await page.waitForTimeout(gap); } };
  const report = async (label) => {
    await page.waitForTimeout(600);
    const v = await page.evaluate(() => document.querySelector('.ssg-note-editor-input')?.value ?? null);
    const after = await L.rows(page);
    const ch = after.map((r, i) => [r, before[i]]).filter(([a, b]) => JSON.stringify(a) !== JSON.stringify(b)).map(([a, b]) => `${a.id}.note: ${JSON.stringify(b.note)} -> ${JSON.stringify(a.note)}`);
    console.log(`${label}: note editor value=${JSON.stringify(v)} | cells changed: ${JSON.stringify(ch)}`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  };
  // first open (lazy chunk) via Shift+F2, human-like 60ms gaps
  await L.clickCell(page, 'o-3', 'note');
  await page.keyboard.press('Shift+F2');
  await typeFast('call back', 60);
  await report(`x${rate} first open Shift+F2 gap60`);
  // second open, 60ms gaps
  await L.clickCell(page, 'o-4', 'note');
  await page.keyboard.press('Shift+F2');
  await typeFast('call back', 60);
  await report(`x${rate} 2nd open Shift+F2 gap60`);
  // menu item click then type
  await L.clickCell(page, 'o-5', 'note');
  await L.clickCell(page, 'o-5', 'note', { button: 'right' });
  await page.waitForTimeout(400);
  await L.clickMenuItem(page, 'Add note');
  await typeFast('call back', 60);
  await report(`x${rate} menu Add note gap60`);
  await browser.close();
})();
