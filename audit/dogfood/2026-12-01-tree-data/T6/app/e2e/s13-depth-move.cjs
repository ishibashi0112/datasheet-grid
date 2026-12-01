// 13. defaultOpenDepth の表で、深さの違う所へ移すと開閉が変わる?
const { launch, checkTree } = require('./lib.cjs');
(async () => {
  for (const prep of ['なし', '印で一度開閉した後', 'applyState(getState()) で固めた後']) {
    const { browser, page, logs } = await launch({ query: '?initial=off' }); // depth 2
    const p = await page.evaluate(() => {
      const rows = window.__rows;
      const ceo = rows.find((r) => r.title === '社長');
      const L = rows.find((r) => r.title === '係長');
      const H = rows.find((r) => r.title === '本部長');
      const L2 = rows.filter((r) => r.title === '係長')[1];
      return { ceo, L, H, L2 };
    });
    if (prep.startsWith('applyState')) {
      await page.evaluate(() => window.__grid.applyState({ closedTreeRows: window.__grid.getState().closedTreeRows }));
      await page.waitForTimeout(200);
    } else if (prep !== 'なし') {
      // ほかの行を 1 回開いて閉じる(状態を「手で変えた」にする)
      await page.evaluate((k) => { window.__grid.setTreeRowOpen(k, false); window.__grid.setTreeRowOpen(k, true); }, p.H.id);
      await page.waitForTimeout(200);
    }
    const closed = () => page.evaluate(() => new Set(window.__grid.getState().closedTreeRows ?? []));
    const isClosed = (k) => page.evaluate((k) => (window.__grid.getState().closedTreeRows ?? []).includes(k), k);
    console.log(`[${prep}] 移す前: 係長 L 閉=${await isClosed(p.L.id)} 本部長 H 閉=${await isClosed(p.H.id)}`);
    // 係長 L(深さ 4・既定で閉)を社長の直下(深さ 1)へ、本部長 H(深さ 1・既定で開)を係長 L2 の下(深さ 5)へ
    await page.evaluate((p) => {
      window.__grid.applyRows(window.__rows.map((r) => (r.id === p.L.id ? { ...r, managerId: p.ceo.id } : r.id === p.H.id ? { ...r, managerId: p.L2.id } : r)));
    }, p);
    const sl0 = await page.evaluate(() => window.__stateLog.length);
    await page.waitForTimeout(400);
    console.log(`[${prep}] onStateChange(移した後)`, (await page.evaluate(() => window.__stateLog.length)) - sl0 >= 0 ? await page.evaluate(() => window.__stateLog.length) : '');
    console.log(`[${prep}] 移した後: 係長 L 閉=${await isClosed(p.L.id)} 本部長 H 閉=${await isClosed(p.H.id)} onTreeRowOpenChange=${await page.evaluate(() => window.__openLog.length)}`);
    await checkTree(page, `[${prep}] 深さの違う所へ移した`);
    await page.evaluate(() => window.__grid.undo());
    await page.waitForTimeout(300);
    console.log(`[${prep}] 元に戻す: 係長 L 閉=${await isClosed(p.L.id)} 本部長 H 閉=${await isClosed(p.H.id)}`);
    await browser.close();
  }
})();
