const L = require('./lib.cjs');
const readClip = (page) => page.evaluate(async () => { const items = await navigator.clipboard.read(); const out = {}; for (const it of items) for (const t of it.types) out[t] = await (await it.getType(t)).text(); return out; });
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/');
  const initial = await L.serverRows();
  // (3) filter then replace all
  await page.fill('input[placeholder="Filter all columns"]', 'Nagoya');
  await page.waitForTimeout(800);
  await (await L.cellLocator(page, initial.find((r) => r.customer.includes('Nagoya')).id, 'subject')).click();
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  // record message / button text states during replace all
  await page.evaluate(() => {
    window.__states = [];
    const rec = () => { const m = document.querySelector('.ssg-find-bar-message')?.textContent; const b = [...document.querySelectorAll('.ssg-find-bar-text-btn')].map((x) => x.textContent + (x.disabled ? '(disabled)' : '')).join('|'); const c = document.querySelector('.ssg-find-bar-count')?.textContent; const s = `${c} :: ${m} :: ${b}`; if (window.__states.at(-1) !== s) window.__states.push(s); };
    new MutationObserver(rec).observe(document.querySelector('.ssg-find-bar'), { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await page.keyboard.type('K.K.');
  await L.waitCount(page);
  await page.fill(L.F.repl, 'Co., Ltd.');
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  await (await L.btn(page, 'Replace all')).click();
  await page.waitForTimeout(800);
  const changed = (await L.appState(page)).rowsChanges.flatMap((c) => c.changed);
  const allNagoya = changed.every((c) => c.before.customer?.includes('Nagoya') || c.before.subject?.includes('Nagoya') || c.before.summary?.includes('Nagoya'));
  console.log('(3) filtered replace all: changed', changed.length, 'all Nagoya rows?', allNagoya, 'expected', initial.filter((r) => r.customer === 'Nagoya Precision K.K.').length);
  console.log('    states', await page.evaluate(() => window.__states));
  await page.fill('input[placeholder="Filter all columns"]', '');
  await page.waitForTimeout(800);
  // (7) current index preserved across refresh
  await page.focus(L.F.query);
  await page.fill(L.F.query, 'Kobe Marine Supply');
  await L.waitCount(page);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(100); }
  const before = await L.findState(page);
  await page.selectOption('[data-testid="sim"]', 'ok');
  await page.click('[data-testid="btn-save"]');
  await page.waitForFunction(() => window.__rc2.refreshes > 0, null, { timeout: 10000 });
  await page.waitForTimeout(800);
  const after = await L.findState(page);
  console.log('(7) before refresh', before.count, 'after refresh', after.count, 'refreshes', (await L.appState(page)).refreshes);
  // (10) cut with rich + headers
  await page.focus(L.F.query);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Home');
  await page.waitForTimeout(500);
  await (await L.cellLocator(page, 'INQ-00004', 'subject')).click();
  await (await L.cellLocator(page, 'INQ-00005', 'customer')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+x');
  await page.waitForTimeout(400);
  const cut = await readClip(page);
  console.log('(10) cut types', Object.keys(cut), 'tsv', JSON.stringify(cut['text/plain']), 'html has <th>?', /<th/.test(cut['text/html'] || ''));
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  await (await L.cellLocator(page, 'INQ-00020', 'subject')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(500);
  const cutCh = (await L.appState(page)).rowsChanges.flatMap((c) => c.changed);
  console.log('    paste after cut:', JSON.stringify(cutCh.map((c) => [c.id, c.after])));
  // copy with headers, then sort (via applyState), then paste -> header row as values
  await (await L.cellLocator(page, 'INQ-00001', 'status')).click();
  await (await L.cellLocator(page, 'INQ-00002', 'priority')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__rc2.handle().applyState({ sort: [{ columnKey: 'id', direction: 'desc' }] }));
  await page.waitForTimeout(500);
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  const firstRow = await page.evaluate(() => [...document.querySelectorAll('[data-row-key]')].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).find((e)=>e.getBoundingClientRect().top>150)?.getAttribute('data-row-key'));
  await (await L.cellLocator(page, firstRow, 'status')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(500);
  const pch = (await L.appState(page)).rowsChanges.flatMap((c) => c.changed);
  console.log('    paste with headers after sort:', JSON.stringify(pch.map((c) => [c.id, c.after])));
  console.log('LOGS\n' + logs.filter((l) => !/DevTools|HMR|503/.test(l)).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
