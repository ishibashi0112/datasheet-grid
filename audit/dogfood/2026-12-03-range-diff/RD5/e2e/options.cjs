// 削除の行 × 並べ替え・絞り込み・changedOnly・showOriginal・コピー
const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
  await page.evaluate(fs.readFileSync(__dirname + '/check.js', 'utf8'));
  await page.evaluate(fs.readFileSync(__dirname + '/mydiff.js', 'utf8'));
  const chk = async (label) => { await page.waitForTimeout(400); const r = await page.evaluate(() => { const c = window.__check(window.__app.decorations()); const d = window.__mydiff(); return { issues: c.issues.slice(0, 6), removedSeen: c.removedSeen, addedSeen: c.addedSeen, unsaved: c.unsavedSeen, bar: document.querySelector('.ssg-bar-chip--diff')?.textContent, count: [...document.querySelectorAll('.ssg-bar-chip')].map((e) => e.textContent).slice(0, 4).join(' | '), problems: d.problems, decos: c.decoResults.filter((x) => Object.keys(x.panes).length).map((x) => x.id + ':' + Object.values(x.panes).map((v) => v.diff ?? 'only').join(',')).join(' ') }; }); console.log(label, JSON.stringify(r)); return r; };
  // 削除の行の 1 つ(S-00282)の前後に範囲を置く
  await page.evaluate(() => { const a = window.__app; a.setExtra([{ id: 'around-removed', rowKeys: ['S-00281', 'S-00283'], columnKeys: ['staff', 'store'], label: '削除の前後', color: '#0891b2' }]); a.flush(); });
  // ---- changedOnly
  await page.locator('label', { hasText: '変更だけ' }).locator('input').check();
  const c1 = await chk('changedOnly on');
  const visCount = await page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent);
  console.log('row count chip:', visCount);
  await shot(page, `opt-${mode}-changedOnly`);
  // changedOnly のまま 1 つの変更を打ち直して消す → すぐ外れるか
  await page.click('[data-test=next]'); await page.waitForTimeout(300);
  const a = await page.evaluate(() => { const el = document.querySelector('.ssg-body-cell[id$=active-cell]'); return { key: el.closest('[data-row-key]').getAttribute('data-row-key'), col: el.getAttribute('data-ssg-col-key') }; });
  console.log('active in changedOnly', a);
  await page.evaluate(() => window.__app.grid.focus());
  await page.keyboard.press('Control+z'); // nothing to undo yet
  // changedOnly で ▼ を 20 回、表示の順に回るか
  const seq = [];
  for (let i = 0; i < 20; i++) { await page.click('[data-test=next]'); await page.waitForTimeout(120); seq.push(await page.evaluate(() => { const t = document.querySelector('.ssg-body-row--change-target'); if (t) return 'R:' + t.getAttribute('data-row-key'); const el = document.querySelector('.ssg-body-cell[id$=active-cell]'); return el ? el.closest('[data-row-key]').getAttribute('data-row-key') + '/' + el.getAttribute('data-ssg-col-key') : null; })); }
  console.log('changedOnly next seq', seq.join(' '));
  await chk('changedOnly after next x20');
  await page.locator('label', { hasText: '変更だけ' }).locator('input').uncheck();
  // ---- showOriginal
  await page.locator('label', { hasText: '前の値' }).locator('input').check();
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 65 * 36 - 300; });
  await chk('showOriginal on');
  await shot(page, `opt-${mode}-showOriginal`);
  const origHtml = await page.evaluate(() => document.querySelector('.ssg-body-cell--unsaved')?.innerHTML);
  console.log('showOriginal cell html', origHtml);
  await page.locator('label', { hasText: '前の値' }).locator('input').uncheck();
  // ---- showRemoved off/on
  await page.locator('label', { hasText: '削除の行' }).locator('input').uncheck();
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 282 * 36 - 300; });
  await chk('showRemoved off @282');
  await page.locator('label', { hasText: '削除の行' }).locator('input').check();
  await chk('showRemoved on @282');
  await shot(page, `opt-${mode}-removed-around`);
  // ---- コピー: 削除の行をまたぐ範囲(S-00281..S-00283 の staff..store)
  const r1 = page.locator('.ssg-body-row[data-row-key="S-00281"] [data-ssg-col-key="staff"]');
  const r3 = page.locator('.ssg-body-row[data-row-key="S-00283"] [data-ssg-col-key="store"]');
  const b1 = await r1.boundingBox(); const b3 = await r3.boundingBox();
  await page.mouse.move(b1.x + 10, b1.y + 10); await page.mouse.down(); await page.mouse.move(b3.x + 10, b3.y + 10, { steps: 5 }); await page.mouse.up();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('copied across removed row:', JSON.stringify(clip));
  const selInfo = await page.evaluate(() => document.querySelector('.ssg-bar')?.textContent?.slice(-60));
  console.log('bar after select', selInfo);
  await shot(page, `opt-${mode}-copy-range`);
  // 貼り付け: 削除の行をまたいで 3 行貼る(削除の行は飛ばすか)
  await page.evaluate(() => navigator.clipboard.writeText('P1\tQ1\nP2\tQ2\nP3\tQ3'));
  await page.locator('.ssg-body-row[data-row-key="S-00280"] [data-ssg-col-key="memo"]').click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(400);
  console.log('after paste rows 280..283 memo/next', await page.evaluate(() => ['S-00280', 'S-00281', 'S-00282', 'S-00283', 'S-00284'].map((k) => { const r = window.__app.rawRows().find((x) => x.id === k); return k + '=' + (r ? r.memo : '(none)'); }).join(' ')));
  await chk('after paste across removed');
  await page.keyboard.press('Control+z');
  await chk('undo paste');
  // ---- ↑↓ で削除の行を飛ばすか
  await page.locator('.ssg-body-row[data-row-key="S-00281"] [data-ssg-col-key="staff"]').click();
  await page.keyboard.press('ArrowDown');
  const afterDown = await page.evaluate(() => { const el = document.querySelector('.ssg-body-cell[id$=active-cell]'); return el?.closest('[data-row-key]')?.getAttribute('data-row-key'); });
  console.log('ArrowDown from S-00281 ->', afterDown);
  // ---- 削除の行を押す / ダブルクリック
  await page.locator('.ssg-body-row[data-row-key="S-00282"] [data-ssg-col-key="staff"]').dblclick();
  await page.waitForTimeout(300);
  console.log('dblclick removed row: editor?', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor-input, [class*=editor]')), 'active', await page.evaluate(() => document.querySelector('.ssg-body-cell[id$=active-cell]')?.closest('[data-row-key]')?.getAttribute('data-row-key')));
  await page.keyboard.press('Escape');
  // ---- 全体の検索(グローバルフィルター): 削除の行の担当の名前
  const remStaff = await page.evaluate(() => window.__app.baseline().find((r) => r.id === 'S-00282').staff);
  await page.locator('input[placeholder*=グローバル]').fill(remStaff);
  await page.waitForTimeout(800);
  const fr = await chk(`global filter "${remStaff}"`);
  const hasRemoved = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row--removed')].map((e) => e.getAttribute('data-row-key')));
  console.log('removed rows shown under filter', [...new Set(hasRemoved)]);
  await shot(page, `opt-${mode}-filter`);
  // 絞り込み中のコピー(全部)
  await page.locator('.ssg-body-cell[data-ssg-col-key="staff"]').first().click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText());
  console.log('copy all under filter lines', clip2.split('\n').length, 'contains removed key S-00282?', clip2.includes('S-00282'));
  await page.locator('input[placeholder*=グローバル]').fill('');
  await page.waitForTimeout(500);
  // ---- エクスポート
  const exp = await page.evaluate(() => { const d = window.__app.grid.getExportData(); return { n: d.rows?.length ?? d.length, keys: JSON.stringify(d).includes('S-00282') }; });
  console.log('getExportData rows', exp);
  console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence/.test(l)).join('\n').slice(0, 3000));
  await browser.close();
})();
