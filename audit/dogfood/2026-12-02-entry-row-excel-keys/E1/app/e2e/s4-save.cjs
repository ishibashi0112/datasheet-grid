// 保存の流れ: 送る内容 / 待つ間の変更 / 失敗 / 採番し直し
const L = require('./lib.cjs');
const { NEW } = L;
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const ch = async (tag) => p(tag, JSON.stringify(await L.changes(page)));
  await L.addOrder(page, { customer: 'C-001', code: 'BLT-M6', name: '六角ボルト M6', qty: 100, price: 12 });
  await L.addOrder(page, { customer: 'C-002', code: 'NUT-M6', name: '六角ナット M6', qty: 200, price: 6 });
  const [a1, a2] = (await L.rowsInfo(page)).last.slice(-2).map((r) => r.id);
  p('added keys', a1, a2);
  // 既存行の数量を直す
  await L.clickCell(page, 'o-5', 'qty'); await page.keyboard.type('77'); await page.keyboard.press('Enter');
  // 行を 2 つ選んで消す
  await L.checkRow(page, 'o-10'); await L.checkRow(page, 'o-11');
  await page.click('[data-testid=remove]'); await page.waitForTimeout(300);
  await ch('before save');
  p('badge', await page.textContent('[data-testid=unsaved-badge]'));
  await L.shot(page, '30-before-save');
  // 保存(成功させる)→ 待つ間に: 1 行足す・o-6 を直す・足した行 a1 の品名を直す・o-12 を消す
  await page.evaluate(() => { window.__server.forceNext = 'ok'; window.__server.delayMs = 6000; });
  await page.click('[data-testid=save]');
  await page.waitForTimeout(50);
  const tStart = Date.now();
  await L.addOrder(page, { customer: 'C-003', code: 'PIP-20', name: '鋼管 20A 1m', qty: 3, price: 1450 });
  const c1 = (await L.rowsInfo(page)).last.slice(-1)[0].id;
  await L.clickCell(page, 'o-6', 'qty'); await page.keyboard.type('66'); await page.keyboard.press('Enter');
  await L.clickCell(page, a1, 'productName'); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('六角ボルト M6 ステンレス'); await page.keyboard.press('Enter');
  await L.checkRow(page, 'o-12'); await page.click('[data-testid=remove]');
  p('ops during wait took', Date.now() - tStart, 'ms (server delay 6000)');
  p('log at end of ops', JSON.stringify(await page.evaluate(() => window.__app.log().slice(0, 3))));
  await page.waitForTimeout(Math.max(0, 6500 - (Date.now() - tStart)));
  await page.evaluate(() => { window.__server.delayMs = 800; });
  p('log', JSON.stringify(await page.evaluate(() => window.__app.log().slice(0, 4))));
  p('server', JSON.stringify(await L.serverState(page)));
  await ch('after save 1');
  p('expect: added=[' + c1 + '] rows=[o-6:qty, ' + a1 + ':productName] removed=[o-12]');
  p('rows tail', JSON.stringify((await L.rowsInfo(page)).last));
  p('badge', await page.textContent('[data-testid=unsaved-badge]'));
  await L.shot(page, '31-after-save1');
  // a1 の品名のセルの印(三角)とツールチップ
  await page.evaluate((k) => window.__app.grid().revealRow(k, { columnKey: 'productName' }), a1); await page.waitForTimeout(300);
  const a1cell = await page.evaluate((k) => { const c = document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="productName"]`); return c ? { cls: c.className, desc: c.getAttribute('aria-description') || c.getAttribute('aria-describedby'), tip: c.getAttribute('data-ssg-tooltip') } : null; }, a1);
  p('a1 productName cell', JSON.stringify(a1cell));
  const a1hdr = await page.evaluate((k) => { const r = document.querySelector(`.ssg-body-row[data-row-key="${k}"][data-pane=left]`); return r ? { rowCls: r.className, hdr: r.querySelector('[role=rowheader]')?.className, orderNo: r.innerText } : null; }, a1);
  p('a1 row', JSON.stringify(a1hdr));
  // 2 回目: 失敗
  await page.evaluate(() => { window.__server.forceNext = 'fail'; });
  await page.click('[data-testid=save]'); await page.waitForTimeout(1300);
  p('log', JSON.stringify(await page.evaluate(() => window.__app.log().slice(0, 2))));
  await ch('after failed save');
  // 3 回目: 成功
  await page.evaluate(() => { window.__server.forceNext = 'ok'; });
  await page.click('[data-testid=save]'); await page.waitForTimeout(1300);
  p('log', JSON.stringify(await page.evaluate(() => window.__app.log().slice(0, 2))));
  await ch('after save 3');
  p('server', JSON.stringify((await L.serverState(page)).requests.slice(-1)));
  // サーバーとクライアントの行が一致するか
  const diff = await page.evaluate(() => {
    const client = window.__app.rows();
    const server = window.__server.rows;
    const out = [];
    if (client.length !== server.size) out.push(`length ${client.length} vs ${server.size}`);
    for (const r of client) { const s = server.get(r.id); if (!s) { out.push('missing on server ' + r.id + ' ' + r.orderNo); continue; } for (const k of Object.keys(r)) if (JSON.stringify(r[k]) !== JSON.stringify(s[k])) out.push(`${r.orderNo}.${k}: ${JSON.stringify(r[k])} vs ${JSON.stringify(s[k])}`); }
    return out;
  });
  p('client vs server diff', JSON.stringify(diff));
  p('badge', await page.textContent('[data-testid=unsaved-badge]'));
  await L.shot(page, '32-after-save3');
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
