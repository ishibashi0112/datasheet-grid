// 12. エクスポート: treeLevels の scope ごとの中身、行選択と scope selection、CSV の treeIndent
const { launch, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch({ query: '?initial=off' }); // depth 2
  const r = await page.evaluate(() => {
    const g = window.__grid;
    const out = {};
    for (const scope of ['view', 'raw', 'rendered']) {
      const d = g.getExportData({ scope });
      out[scope] = { rows: d.rows.length, levels: d.treeLevels?.length, first: d.treeLevels?.slice(0, 6), firstName: d.rows.slice(0, 3).map((x) => x[0].text) };
    }
    return out;
  });
  console.log('scope 別:', JSON.stringify(r));
  // raw の treeLevels が rows の順の深さか
  const raw = await page.evaluate(() => {
    const d = window.__grid.getExportData({ scope: 'raw' });
    const rows = window.__rows;
    const byId = new Map(rows.map((x) => [x.id, x]));
    const depth = (x) => { let n = 0; let c = x.managerId; while (c && byId.has(c)) { n++; c = byId.get(c).managerId; } return n; };
    let bad = 0;
    rows.forEach((x, i) => { if (d.treeLevels[i] !== depth(x)) bad++; if (d.rows[i][1].text !== x.employeeNo) bad += 1000; });
    return bad;
  });
  console.log('raw の treeLevels のずれ:', raw);
  // 行選択(チェックボックス)だけがあるときの scope selection
  const k = await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="3"]').getAttribute('data-row-key'));
  await page.locator(`.ssg-body-row[data-pane="left"][data-row-key="${k}"] .ssg-row-header-cell`).click();
  await page.keyboard.press('Escape');
  const sel = await page.evaluate(() => {
    const d = window.__grid.getExportData({ scope: 'selection' });
    return { rows: d.rows.length, levels: d.treeLevels, sel: window.__grid.getSelection(), rowSel: window.__grid.getSelectedRowKeys() };
  });
  console.log('行選択だけ + scope selection:', JSON.stringify(sel));
  // セル範囲(親と子にまたがる)で scope selection
  const b = await cellBox(page, k, 'name');
  await page.mouse.click(b.x + b.width - 20, b.y + b.height / 2);
  await page.evaluate((k) => window.__grid.setTreeRowOpen(k, true), k);
  await page.waitForTimeout(300);
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  const sel2 = await page.evaluate(() => {
    const d = window.__grid.getExportData({ scope: 'selection' });
    return { rows: d.rows.map((r) => r.map((c) => c.text).join('|')), levels: d.treeLevels, csv: window.__grid.exportCsv({ scope: 'selection', treeIndent: '- ' }) };
  });
  console.log('範囲 + scope selection:', JSON.stringify(sel2));
  // コピー(Ctrl+C)の TSV の木の列は字下げしない?
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  console.log('コピー:', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  // CSV の字下げ: 閉じた中の行も出る
  const csv = await page.evaluate(() => window.__grid.exportCsv({ treeIndent: true }).split('\r\n').slice(0, 6));
  console.log('CSV treeIndent:', JSON.stringify(csv));
  const csvN = await page.evaluate(() => window.__grid.exportCsv({ treeIndent: true }).split('\r\n').length);
  console.log('CSV 行数(見出し込み)', csvN);
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();
