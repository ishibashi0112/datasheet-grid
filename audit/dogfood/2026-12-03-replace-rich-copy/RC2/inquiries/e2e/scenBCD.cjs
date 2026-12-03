const L = require('./lib.cjs');
async function replaceAll(page, q, r) {
  await page.evaluate(() => { window.__rc2.rowsChanges.length = 0; });
  const st0 = await L.findState(page);
  if (!st0) { await page.keyboard.press('Control+h'); await page.waitForSelector(L.F.repl); }
  await page.fill(L.F.query, q);
  await L.waitCount(page);
  const before = await L.findState(page);
  await page.fill(L.F.repl, r);
  await (await L.btn(page, 'Replace all')).click();
  await page.waitForFunction(() => /Replaced|Nothing/.test(document.querySelector('.ssg-find-bar-message')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(300);
  const after = await L.findState(page);
  const st = await L.appState(page);
  const changed = st.rowsChanges.flatMap((c) => c.changed);
  const cols = {};
  for (const ch of changed) for (const k of Object.keys(ch.after)) { cols[k] = cols[k] || []; cols[k].push(`${ch.before[k]} -> ${ch.after[k]}`); }
  const summary = Object.fromEntries(Object.entries(cols).map(([k, v]) => [k, { n: v.length, samples: [...new Set(v)].slice(0, 4) }]));
  console.log(`\n== "${q}" -> "${r}"`);
  console.log(' before:', before.count, ' after:', after.count, '| msg:', after.msg, '| onRowsChange calls:', st.rowsChanges.length);
  console.log(' changed:', JSON.stringify(summary, null, 1));
  return { before, after, changed };
}
(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.open('/');
  const initial = await L.serverRows();
  await (await L.cellLocator(page, 'INQ-00005', 'subject')).click();
  // display of date and priority
  console.log('date cell text:', await (await L.cellLocator(page, 'INQ-00005', 'receivedAt')).textContent());
  // B: select label + text columns
  const expOpen = initial.filter((r) => r.status === 'open').length;
  const expSubj = initial.filter((r) => /open/i.test(r.subject)).length;
  const expSum = initial.filter((r) => /open/i.test(r.summary)).length;
  console.log('expected open status', expOpen, 'subject', expSubj, 'summary', expSum);
  await replaceAll(page, 'Open', 'Closed');
  await page.keyboard.press('Escape').catch(() => {});
  // C1: assignee full label
  const expSato = initial.filter((r) => r.assignee === 'u01').length;
  console.log('\nexpected Sato rows', expSato);
  await (await L.cellLocator(page, 'INQ-00005', 'subject')).click();
  await page.keyboard.press('Control+h');
  await replaceAll(page, 'Sato Haruka (佐藤 遥)', 'Suzuki Ken (鈴木 健)');
  // C2: partial label -> not a candidate
  await replaceAll(page, 'Suzuki Ken', 'Kato Ken');
  // C3: label -> value string? "Emily Clark" -> "u01"
  await replaceAll(page, 'Emily Clark', 'u01');
  // D1: readOnly ID
  await replaceAll(page, 'INQ-0000', 'X-');
  // D2: date column
  await replaceAll(page, '2026-09-0', '2026-10-0');
  // D3: number (priority) and mixed
  await replaceAll(page, 'Model X200', 'Model X300');
  // D4: something that only appears in summary with Japanese
  await replaceAll(page, '配送業者', '運送会社');
  // single replace on a skipped cell
  await page.fill(L.F.query, 'INQ-00009');
  await L.waitCount(page);
  await page.fill(L.F.repl, 'zzz');
  await (await L.btn(page, 'Replace')).click();
  await page.waitForTimeout(300);
  console.log('\nsingle replace on readOnly:', await L.findState(page));
  const st = await L.appState(page);
  console.log('unsaved after all:', st.unsavedRows, st.unsavedCells);
  console.log('JP scan (UI):', (await L.scanJapaneseUi(page)).filter((s) => !/Unsaved \(was/.test(s)));
  await L.shot(page, 'BCD-end.png', { clip: { x: 0, y: 0, width: 1400, height: 500 } });
  console.log('LOGS\n' + logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
