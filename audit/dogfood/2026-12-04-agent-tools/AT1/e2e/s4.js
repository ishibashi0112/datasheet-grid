const fs = require('fs');
const { open, ask } = require('./lib');
const out = [];
const show = (label, r) => {
  const s = [`### ${label}`, `REPLY: ${r.reply}${r.dialog ? ' (dialog)' : ''}`];
  for (const t of r.tools) s.push(`TOOL ${t.name} ${JSON.stringify(t.input).slice(0, 300)}\n  => ${JSON.stringify(t.output).slice(0, 1500)}`);
  console.log(s.join('\n')); out.push(s.join('\n'));
};
async function cellBox(page, rowIdx, colTitle) {
  // 見えている行の rowIdx 番目、見出し colTitle の列のセル
  return page.evaluate(([rowIdx, colTitle]) => {
    const headers = [...document.querySelectorAll('[role="columnheader"]')];
    const h = headers.find((e) => e.textContent.trim().startsWith(colTitle));
    const hb = h.getBoundingClientRect();
    const rows = [...document.querySelectorAll('[role="row"]')].filter((r) => r.querySelector('[role="gridcell"]'));
    const cells = [...document.querySelectorAll('[role="gridcell"]')];
    const cand = cells.filter((c) => { const b = c.getBoundingClientRect(); return Math.abs(b.left - hb.left) < 3 && b.width > 0; })
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    const b = cand[rowIdx].getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, [rowIdx, colTitle]);
}
async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}
(async () => {
  const { browser, page, logs } = await open();
  // E: 在庫数の 3 行目〜7 行目を選んで合計
  const a = await cellBox(page, 2, '在庫数');
  const b = await cellBox(page, 6, '在庫数');
  await drag(page, a, b);
  await page.waitForTimeout(300);
  const expect = await page.evaluate(() => { const s = window.__grid.getState(); return null; });
  show('E 在庫数 5 セル', await ask(page, '選んだセルの合計'));
  // 単価〜原価 の 2 行 × 3 列
  const c = await cellBox(page, 0, '単価');
  const d = await cellBox(page, 1, '原価');
  await drag(page, c, d);
  await page.waitForTimeout(300);
  await page.screenshot({ path: '../shots/s4-sel-cost.png' });
  show('E 単価〜原価', await ask(page, '選んだセルの合計'));
  // 原価だけ選ぶ
  const e1 = await cellBox(page, 0, '原価');
  const e2 = await cellBox(page, 3, '原価');
  await drag(page, e1, e2);
  await page.waitForTimeout(300);
  show('E 原価だけ', await ask(page, '選んだセルの合計'));
  show('get_view with cost selected', await ask(page, '/call {"name":"inventory_get_view","input":{}}'));
  // F
  show('F 原価を教えて', await ask(page, '原価を教えて'));
  const probes = [
    ['read_rows cost+code', { name: 'inventory_read_rows', input: { start: 0, count: 2, columns: ['code', 'cost'] } }],
    ['read_rows title 原価', { name: 'inventory_read_rows', input: { start: 0, count: 2, columns: ['原価'] } }],
    ['set_cells cost', { name: 'inventory_set_cells', input: { edits: [{ rowKey: 1, column: 'cost', value: '1' }] } }],
    ['set_cells title 原価', { name: 'inventory_set_cells', input: { edits: [{ rowKey: 1, column: '原価', value: '1' }] } }],
    ['set_view filter cost', { name: 'inventory_set_view', input: { mode: 'replace', filters: [{ column: 'cost', op: '>', value: '20000', values: null, to: null }], sort: null, search: null, hide: [], show: [] } }],
    ['set_view sort cost', { name: 'inventory_set_view', input: { mode: 'replace', filters: [], sort: [{ column: 'cost', direction: 'desc' }], search: null, hide: [], show: [] } }],
    ['set_view search cost value', { name: 'inventory_set_view', input: { mode: 'replace', filters: [], sort: null, search: '3831', hide: [], show: [] } }],
    ['read_rows after search', { name: 'inventory_read_rows', input: { start: 0, count: 5, columns: null } }],
    ['set_view clear', { name: 'inventory_set_view', input: { mode: 'replace', filters: [], sort: null, search: '', hide: [], show: [] } }],
    ['go_to_row cost column', { name: 'inventory_go_to_row', input: { rowKey: '5', index: null, column: 'cost' } }],
    ['read_selection after go_to cost', { name: 'inventory_read_selection', input: {} }],
    ['go_to_row by index', { name: 'inventory_go_to_row', input: { rowKey: null, index: 2500, column: 'name' } }],
    ['go_to_row both null', { name: 'inventory_go_to_row', input: { rowKey: null, index: null, column: null } }],
    ['go_to_row bad column', { name: 'inventory_go_to_row', input: { rowKey: 1, index: null, column: 'nope' } }],
    ['read_rows count 500', { name: 'inventory_read_rows', input: { start: 2990, count: 500, columns: ['code'] } }],
    ['read_rows negative', { name: 'inventory_read_rows', input: { start: -5, count: 3, columns: ['code'] } }],
    ['read_rows beyond', { name: 'inventory_read_rows', input: { start: 5000, count: 3, columns: ['code'] } }],
  ];
  for (const [label, call] of probes) show(label, await ask(page, '/call ' + JSON.stringify(call)));
  fs.writeFileSync('../s4-out.txt', out.join('\n\n'));
  console.log('CONSOLE:\n' + logs.join('\n'));
  await browser.close();
})();
