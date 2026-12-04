// 編集・打ち直し・元に戻す・revertChanges・右クリックの取り消し・公開(保存)と baseline の差し替え
const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
  await page.evaluate(fs.readFileSync(__dirname + '/check.js', 'utf8'));
  await page.evaluate(fs.readFileSync(__dirname + '/mydiff.js', 'utf8'));
  const out = [];
  const verify = async (label) => {
    await page.waitForTimeout(200);
    const d = await page.evaluate(() => window.__mydiff());
    const c = await page.evaluate(() => window.__check(window.__app.decorations()));
    out.push(`${label}: cells=${d.cells} rows=${d.rows} added=${d.added} removed=${d.removed} n=${d.rowCount} bar="${d.bar}" problems=${JSON.stringify(d.problems)} dom-issues=${JSON.stringify(c.issues.slice(0, 5))}`);
    return d;
  };
  const active = () => page.evaluate(() => { const el = document.querySelector('.ssg-body-cell[id$=active-cell]') || document.querySelector('.ssg-body-cell[aria-selected=true]'); return el ? { key: el.closest('[data-row-key]').getAttribute('data-row-key'), col: el.getAttribute('data-ssg-col-key'), text: el.querySelector('.ssg-cell-value')?.textContent, desc: el.getAttribute('aria-description') } : null; });
  await verify('initial');
  // 1) ▼ で最初の変更のセルへ
  await page.click('[data-test=next]');
  await page.waitForTimeout(300);
  const a1 = await active();
  out.push('first change: ' + JSON.stringify(a1));
  const base1 = await page.evaluate((a) => window.__app.baseline().find((r) => r.id === a.key)[a.col], a1);
  // 2) 打ち直して baseline の値に戻す(text 列 or select 列)
  await page.evaluate(() => window.__app.grid.focus());
  if (a1.col === 'staff' || a1.col === 'memo') {
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+A');
    if (base1) await page.keyboard.type(base1); else await page.keyboard.press('Delete');
    await page.keyboard.press('Enter');
  } else {
    // select はエディタを開いて候補を押す
    await page.keyboard.press('F2');
    await page.waitForTimeout(300);
    const opts = await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map((e) => e.textContent));
    out.push('select options: ' + JSON.stringify(opts));
    await page.locator('[role=option]', { hasText: base1 }).first().click();
  }
  await page.waitForTimeout(300);
  const d2 = await verify('retype-to-baseline');
  // 3) 変更の無いセルを直す(担当)
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  const a3 = await active();
  await page.keyboard.press('F2'); await page.keyboard.press('Control+a');
  await page.keyboard.type('山田 花子');
  await page.keyboard.press('Enter');
  const d3 = await verify(`edit ${JSON.stringify(a3)}`);
  await shot(page, `edit-${mode}-after-edit`);
  // 4) 元に戻す / やり直す
  await page.keyboard.press('Control+z'); await verify('undo-1');
  await page.keyboard.press('Control+z'); await verify('undo-2');
  await page.keyboard.press('Control+Shift+z'); await verify('redo-1');
  await page.keyboard.press('Control+Shift+z'); await verify('redo-2');
  // 5) 一部を元に戻す revertChanges([key])
  const someKeys = await page.evaluate(() => { const g = window.__app.grid.getChanges(); return [g.rows[0].rowKey, g.added[0].rowKey, g.removed[0].rowKey]; });
  out.push('partial revert keys ' + JSON.stringify(someKeys));
  await page.evaluate((k) => window.__app.grid.revertChanges(k), someKeys);
  await verify('revert-partial');
  const posCheck = await page.evaluate((k) => { const rows = window.__app.rawRows(); const base = window.__app.baseline(); const ri = rows.findIndex((r) => r.id === k); const bi = base.findIndex((r) => r.id === k); return { ri, prevInRows: rows[ri - 1]?.id, prevInBase: base[bi - 1]?.id, nextInRows: rows[ri + 1]?.id, nextInBase: base[bi + 1]?.id }; }, someKeys[2]);
  out.push('restored removed row position ' + JSON.stringify(posCheck));
  await page.keyboard.press('Control+z'); await verify('undo partial revert');
  // 6) 全部を元に戻す
  const t0 = Date.now();
  await page.click('[data-test=revert]');
  await page.evaluate(() => window.__app.grid.focus());
  const d6 = await verify(`revert-all (${Date.now() - t0}ms)`);
  const same = await page.evaluate(() => JSON.stringify(window.__app.rows()) === JSON.stringify(window.__app.baseline().map((r) => ({ ...r }))));
  out.push('rows deep-equal baseline (order too): ' + same);
  if (!same) out.push(await page.evaluate(() => { const r = window.__app.rows(), b = window.__app.baseline(); for (let i = 0; i < Math.max(r.length, b.length); i++) if (JSON.stringify(r[i]) !== JSON.stringify(b[i])) return `first diff at ${i}: ${JSON.stringify(r[i])} vs ${JSON.stringify(b[i])}`; return 'len ' + r.length + ' ' + b.length; }));
  await shot(page, `edit-${mode}-after-revert-all`);
  await page.keyboard.press('Control+z');
  await verify('undo revert-all');
  // 7) 右クリックの取り消し
  await page.click('[data-test=next]'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__app.grid.focus());
  const a7 = await active();
  const cell = page.locator(`.ssg-body-row[data-row-key="${a7.key}"] [data-ssg-col-key="${a7.col}"]`);
  await cell.click({ button: 'right' });
  await page.waitForTimeout(300);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].map((e) => e.textContent));
  out.push('context menu: ' + JSON.stringify(items));
  await shot(page, `edit-${mode}-ctxmenu`);
  if (items.length) { await page.locator('[role=menuitem]').first().click(); }
  await verify('ctx revert cell');
  // 8) 公開(保存)
  const pub = async (label) => {
    const before = await page.evaluate(() => { const g = window.__app.grid.getChanges(); return { added: g.added.map((a) => a.rowKey).sort(), removed: g.removed.map((a) => a.rowKey).sort(), rows: g.rows.map((r) => r.rowKey).sort() }; });
    await page.click('[data-test=publish]');
    await page.waitForTimeout(1200);
    const res = await page.evaluate(() => { const log = window.__app.serverLog.at(-1); return { ok: log.ok, insert: log.body.insert.map((r) => r.id).sort(), update: log.body.update.map((r) => r.id).sort(), delete: [...log.body.delete].sort(), status: document.querySelector('[data-test=status]').textContent }; });
    const match = JSON.stringify(res.insert) === JSON.stringify(before.added) && JSON.stringify(res.update) === JSON.stringify(before.rows) && JSON.stringify(res.delete) === JSON.stringify(before.removed);
    out.push(`${label}: ok=${res.ok} sent matches getChanges=${match} counts i${res.insert.length}/u${res.update.length}/d${res.delete.length} status="${res.status}"`);
    return res;
  };
  // 失敗させる
  await page.evaluate(() => { window.__forceFail = true; });
  await pub('publish (forced fail)');
  await verify('after failed publish');
  await page.evaluate(() => { window.__forceFail = false; });
  await pub('publish ok');
  await verify('after publish ok');
  await shot(page, `edit-${mode}-after-publish`);
  // 公開の後に直す → 差分に出るか(セルを押してから)
  await page.locator('.ssg-body-cell[data-ssg-col-key="staff"]').first().click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowDown');
  const a9 = await active();
  await page.keyboard.press('F2');
  await page.keyboard.type('公開後のメモ');
  await page.keyboard.press('Enter');
  await verify(`edit after publish ${JSON.stringify(a9)}`);
  await page.keyboard.press('Control+z');
  await verify('undo after publish (should go back to 0 changes)');
  await page.keyboard.press('Control+z');
  await verify('undo #2 after publish (before publish state; diff vs new baseline)');
  for (const o of out) console.log(o);
  console.log('--- console');
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
