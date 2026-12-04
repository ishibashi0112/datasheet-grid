// 縦に少しずつ・大きくスクロールしたあと、差分の印・削除の行・枠が正しい行に付き続けるか
const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const tag = process.argv[3] || mode;
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
  await page.evaluate(fs.readFileSync(__dirname + '/check.js', 'utf8'));
  // 遠くの行に人と範囲を置く(固定列をまたぐ範囲も)
  const decos = await page.evaluate(() => {
    const app = window.__app;
    const keys = app.rawRows().map((r) => r.id);
    const removed = app.draftInfo.removed;
    const added = app.draftInfo.added;
    app.setPeople((list) => list.map((p, i) => ({ ...p, rowKey: keys[[500, 1500, 2950][i]], columnKey: ['staff', 'store', 'memo'][i] })));
    // 追加の行と変更のある行にまたがる範囲・固定列をまたぐ範囲
    const ai = keys.indexOf(added[3]);
    app.setExtra([
      { id: 'cross', rowKeys: keys.slice(ai - 1, ai + 2), columnKeys: ['id', 'date', 'slot'], label: '取り込みで直した', color: '#0891b2' },
      { id: 'far', rowKeys: keys.slice(2000, 2004), columnKeys: ['role', 'memo'], label: '要確認', lineStyle: 'dashed', color: '#ef4444' },
    ]);
    app.flush();
    return app.decorations().map((d) => ({ id: d.id, rowKeys: d.rowKeys, columnKeys: d.columnKeys }));
  });
  const scroller = '.ssg-scroll-container';
  const box = await page.locator(scroller).first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const all = [];
  const run = async (label) => {
    await page.waitForTimeout(250);
    const r = await page.evaluate((d) => window.__check(d), decos);
    const st = await page.evaluate((s) => document.querySelector(s).scrollTop, scroller);
    all.push({ label, st, issues: r.issues.length, removed: r.removedSeen, added: r.addedSeen, unsaved: r.unsavedSeen, cells: r.cellsChecked, decos: r.decoResults.filter((x) => Object.keys(x.panes).length).map((x) => `${x.id}:${Object.entries(x.panes).map(([p, v]) => p + '=' + (v.diff ?? 'deco-only')).join(',')}`).join(' ') });
    if (r.issues.length) console.log(label, r.issues.slice(0, 10));
  };
  await run('start');
  // 少しずつ(ホイール 120px × 60)
  for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, 120); if (i % 5 === 4) await run(`wheel-${i + 1}`); else await page.waitForTimeout(30); }
  // 大きく(スクロールバーを引いたのと同じ: scrollTop を直接)
  const targets = [18000, 54000, 72000, 36000, 106000, 3000, 0, 107900, 50000];
  for (const t of targets) { await page.evaluate(([s, t]) => { document.querySelector(s).scrollTop = t; }, [scroller, t]); await run(`jump-${t}`); }
  // PageDown / Ctrl+End / Ctrl+Home(キーボード)
  await page.locator('.ssg-body-cell[data-ssg-col-key="staff"]').first().click();
  for (let i = 0; i < 6; i++) { await page.keyboard.press('PageDown'); await run(`pagedown-${i}`); }
  await page.keyboard.press('Control+End'); await run('ctrl-end');
  await page.keyboard.press('Control+Home'); await run('ctrl-home');
  // ▼ を 20 回押す
  for (let i = 0; i < 20; i++) { await page.click('.ssg-bar-diff-nav-btn >> nth=1'); await run(`next-${i}`); }
  await shot(page, `scroll-${tag}-after-next`);
  // ▲ を 5 回
  for (let i = 0; i < 5; i++) { await page.click('.ssg-bar-diff-nav-btn >> nth=0'); await run(`prev-${i}`); }
  // 遠くの飾りへ
  await page.evaluate(([s]) => { document.querySelector(s).scrollTop = 2000 * 36 - 200; }, [scroller]);
  await run('to-far-deco');
  await shot(page, `scroll-${tag}-far-deco`);
  for (const a of all) console.log(JSON.stringify(a));
  console.log('TOTAL issues', all.reduce((s, a) => s + a.issues, 0));
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
