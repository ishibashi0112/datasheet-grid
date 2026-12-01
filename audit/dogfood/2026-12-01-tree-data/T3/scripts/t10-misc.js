// Misc: revealRow on filtered-out row, setTreeRowOpen on leaf, unknown keys in state, onStateChange on mount, refresh during sort+filter.
const L = require('./lib');

(async () => {
  await L.resetServer();
  const { browser, page, logs } = await L.launch();
  const out = [];
  const puts = [];
  page.on('request', (r) => { if (r.url().includes('/api/prefs') && r.method() === 'PUT') puts.push(r.postData()); });
  await L.openWbs(page);
  await page.waitForTimeout(800);
  out.push(`prefs PUT on mount: ${puts.length}`);
  // setTreeRowOpen on leaf / unknown
  await page.evaluate(() => { window.__treeEvents = []; window.__wbsGrid.setTreeRowOpen('T-0004', true); window.__wbsGrid.setTreeRowOpen('NOPE', true); });
  await page.waitForTimeout(300);
  out.push(`setTreeRowOpen(leaf/unknown): events=${JSON.stringify(await page.evaluate(() => window.__treeEvents))}`);
  // setTreeRowOpen on already-open row
  await page.evaluate(() => { window.__treeEvents = []; window.__wbsGrid.setTreeRowOpen('T-0001', true); });
  await page.waitForTimeout(200);
  out.push(`setTreeRowOpen(already open): events=${JSON.stringify(await page.evaluate(() => window.__treeEvents))}`);
  // applyState with unknown key + leaf key
  await page.evaluate(() => window.__wbsGrid.applyState({ closedTreeRows: ['NOPE', 'T-0004', 'T-0001'] }));
  await page.waitForTimeout(400);
  const st = await L.gridState(page);
  out.push(`applyState closedTreeRows [NOPE, T-0004(leaf), T-0001]: getState().closedTreeRows=${JSON.stringify(st.closedTreeRows)}; visible rows=${(await L.readDom(page)).length}`);
  out.push(`  console: ${logs.join(' / ') || '(none)'}`);
  // Now add child to T-0004 later? skip. Reset open
  await page.evaluate(() => window.__wbsGrid.applyState({ closedTreeRows: [] }));
  await page.waitForTimeout(400);
  // revealRow on filtered-out row
  await page.locator('input[placeholder="Filter all columns"]').fill('Billing');
  await page.waitForTimeout(800);
  await page.evaluate(() => { window.__treeEvents = []; });
  const before = await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop);
  await page.evaluate(() => window.__wbsGrid.revealRow('T-2992'));
  await page.waitForTimeout(500);
  out.push(`revealRow(filtered-out): events=${JSON.stringify(await page.evaluate(() => window.__treeEvents))} scroll ${before}->${await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)} active=${JSON.stringify(await L.activeInfo(page))}`);
  // refresh during sort + filter
  await page.evaluate(() => window.__wbsGrid.applyState({ sort: [{ columnKey: 'effort', direction: 'desc' }] }));
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__wbsGrid.setTreeRowOpen('T-0002', false));
  await page.waitForTimeout(300);
  const domA = (await L.readDom(page)).map((d) => `${d.key}:${d.expanded}`).join(',');
  const stA = await L.gridState(page);
  await page.click('[data-testid=reload]');
  await page.waitForTimeout(1500);
  const domB = (await L.readDom(page)).map((d) => `${d.key}:${d.expanded}`).join(',');
  const stB = await L.gridState(page);
  out.push(`refresh during sort+filter: same view? ${domA === domB}; same state? ${JSON.stringify(stA) === JSON.stringify(stB)}`);
  await page.locator('input[placeholder="Filter all columns"]').fill('');
  await page.waitForTimeout(800);
  const stC = await L.gridState(page);
  out.push(`after clearing filter: closed=${stC.closedTreeRows.length} sort=${JSON.stringify(stC.sort)}`);
  // initialState with closedTreeRows and defaultOpenDepth: new parent created later is open?
  out.push('--- console');
  out.push(...logs);
  console.log(out.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
