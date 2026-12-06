const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const setClip = (t) => page.evaluate((t) => navigator.clipboard.writeText(t), t);
  const skipped = (from) => page.evaluate((from) => window.__pasteSkipped.slice(from).map((p) => p.cells.map((c) => `${String(c.rowKey)}:${c.columnKey}:${c.reason}:${c.text}`)), from);
  const nSkip = () => page.evaluate(() => window.__pasteSkipped.length);
  const undo = async () => { await page.keyboard.press('Control+z'); await page.waitForTimeout(300); };
  const idsSummary = (ids) => ids.length > 8 ? `${ids.length} rows ${ids[0]}..${ids.at(-1)}` : ids.join(',');
  async function doPaste(label, text, rk, ck, mods) {
    const n = await logLen(page); const s = await nSkip();
    await setClip(text);
    await clickCell(page, rk, ck, mods || []);
    const st = await state(page);
    await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
    const l = await logSince(page, n);
    pr(label, 'sel', st.sel.range, 'writes', l.map((e) => ({ n: e.n, fields: e.fields, ids: idsSummary(e.ids), sample: e.sample.slice(0, 2) })), 'skipped', await skipped(s));
    return l;
  }
  // E1: 同じ値 3 行を部署の結合へ
  await doPaste('E1 同じ値3行→部署結合', '総務部\n総務部\n総務部', 10, 'dept');
  await undo();
  // E2: 違う値 3 行をチームの結合へ
  await doPaste('E2 違う値3行→チーム結合', 'A班\nB班\nC班', 10, 'team');
  await page.evaluate(() => window.__grid.scrollToRow(0)); await page.waitForTimeout(200);
  await shot(page, 't06-E2');
  await undo();
  // E3: 1 つの値を結合へ
  await doPaste('E3 1値→チーム結合', '営業一課', 10, 'team');
  await undo();
  // E4: 2 列 x 3 行を 役職(結合なし)→ 氏名 に (ふつう)
  await doPaste('E4 2x3 → 役職/氏名 row 2', '主任\t佐藤 花子\n担当\t鈴木 一郎\n担当\t高橋 健太', 2, 'role');
  await undo();
  // E5: 3 列 x 3 行: チーム(結合の 2..4 行目に当たる)から
  await doPaste('E5 3x3 → 在籍(行 6 = 結合 5..12 の 2 行目)から', 'true\t1234\tメモA\nfalse\t2345\tメモB\ntrue\t3456\tメモC', 6, 'active');
  await undo();
  // E6: 部署から 2 列 x 2 行を 退職者を含む所に(行 3..4: 4 は退職者)
  await doPaste('E6 部署/チーム 2x2 → 行3', '人事部\t採用チーム\n人事部\t採用チーム', 3, 'dept');
  await undo();
  // E7: 結合の下の端をまたぐ: 営業部の最後(行 159)から 4 行(行 159..162 = 営業部 1 行 + 開発部 3 行)
  const lastEigyo = await page.evaluate(() => window.__rows().filter((r) => r.dept === '営業部').at(-1).id);
  await doPaste('E7 4 行を営業部の最後の行から(開発部の結合の上 3 行にかかる)', '経理部\n経理部\n経理部\n経理部', lastEigyo, 'name');
  await undo();
  const firstKaihatsu = lastEigyo + 1;
  await doPaste('E8 2 行 「X部/X部」を 開発部の結合(157 行)へ(上の 2 行ぶんだけ)', 'X部\nX部', firstKaihatsu, 'dept');
  await undo();
  // E9: 内線(reject)の結合なし列に不正値
  await doPaste('E9 内線に不正値', '12\n2345', 2, 'ext');
  await undo();
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
