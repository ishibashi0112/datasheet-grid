const L = require('./lib.cjs');
const fs = require('fs');
const path = require('path');
(async () => {
  const dark = process.argv[2] === 'dark';
  await L.resetServer();
  const { browser, context, page, logs } = await L.open('/', { colorScheme: dark ? 'dark' : 'light' });
  if (dark) {
    const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    console.log('html.dark', isDark);
  }
  await (await L.cellLocator(page, 'INQ-00001', 'id')).click();
  // extend to receivedAt by keyboard: Shift+End, Shift+Down x5
  await page.keyboard.press('Shift+End');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(500);
  const clip = await page.evaluate(async () => {
    const items = await navigator.clipboard.read();
    const out = {};
    for (const item of items) for (const t of item.types) out[t] = await (await item.getType(t)).text();
    return out;
  });
  const tag = dark ? 'dark' : 'light';
  fs.writeFileSync(path.join(L.SHOTS, `copy-${tag}.html`), clip['text/html'] || '');
  fs.writeFileSync(path.join(L.SHOTS, `copy-${tag}.tsv`), clip['text/plain'] || '');
  console.log('types', Object.keys(clip));
  console.log('TSV:\n' + clip['text/plain']);
  console.log('HTML length', (clip['text/html'] || '').length);
  console.log((clip['text/html'] || '').replace(/></g, '>\n<').slice(0, 5000));
  // paste into a contenteditable on a blank page of the same origin
  const p2 = await context.newPage();
  await p2.goto(L.BASE + '/api/inquiries/log');
  await p2.setContent(`<html><body style="font-family:Arial;background:#fff;color:#222;padding:16px"><p>Mail compose (contenteditable):</p><div id="ed" contenteditable="true" style="min-height:200px;border:1px dashed #999;padding:8px"></div></body></html>`);
  await p2.click('#ed');
  await p2.keyboard.press('Control+v');
  await p2.waitForTimeout(400);
  await p2.screenshot({ path: path.join(L.SHOTS, `paste-${tag}.png`), fullPage: true });
  console.log('pasted html (first 300):', (await p2.innerHTML('#ed')).slice(0, 300));
  // paste back into grid immediately (headers should be skipped)
  await page.bringToFront();
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  await (await L.cellLocator(page, 'INQ-00010', 'id')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(500);
  const st = await L.appState(page);
  console.log('paste back: changed rows', st.rowsChanges.flatMap((c) => c.changed).map((c) => c.id + ' ' + JSON.stringify(c.after)).slice(0, 8));
  console.log('LOGS\n' + logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
