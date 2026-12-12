// 追加(1.19.0): 複数の範囲の選択(multiRangeSelection)の実ブラウザでの確かめ。?s=basic に __setProps で multiRangeSelection を渡す。
//   足し方(Ctrl + クリック・Ctrl + ドラッグ・行番号・列見出し・選んだ所の上・Mac の ⌘ と Ctrl + クリック)/ 見た目(足した範囲は
//   1px の枠・最後の範囲は今の枠・重なり・aria-selected・固定列をまたぐ範囲・縦のスクロール)/ 下部バー(番地・「ほか N」・重なりを
//   1 回で数える・集計)/ すべての範囲に効くもの(Delete と元に戻す 1 回・1 つのセルの貼り付け・Ctrl+Enter・右クリックの標準の項目・
//   検索の「選んだ範囲だけ」)/ コピー(行か列がそろうとき・つなげないとき・重なり・切り取り・2 つ以上のセルの貼り付けは案内)/ 最後の
//   範囲だけ(Shift + クリック・Shift + 矢印・フィルハンドル)/ 外れ方(クリック・矢印・Ctrl+A・Esc・並べ替え・ページ替え・prop を外す)/
//   ハンドル(selectRanges / getSelectionRanges / 100 まで)/ ページ送りの表の列の範囲の数 / 英語。
//   React 版と Solid 版(SSG_AUDIT_FRAMEWORK=solid)の両方で回す。スクリーンショットは .out/multi-range-*.png。
import { open, check, skip, summary, OUT, FRAMEWORK, BROWSER, SUPPORTS, unexpectedPageErrors, waitIdle, focusGrid, scrollTo, pasteText } from './pw.mjs';

const tag = `${FRAMEWORK}-${BROWSER}`;

const cellBox = async (page, rowIndex, key) =>
  page.locator(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`).first().boundingBox();
const pointOf = async (page, rowIndex, key) => {
  const box = await cellBox(page, rowIndex, key);
  return { x: box.x + Math.min(box.width / 2, 30), y: box.y + box.height / 2 };
};
// 修飾キーを押したまま押す(Playwright の mouse.click は修飾キーを取らないので keyboard.down / up で包む)。
const withKey = async (page, key, action) => {
  if (key) await page.keyboard.down(key);
  try {
    await action();
  } finally {
    if (key) await page.keyboard.up(key);
  }
};
const click = async (page, rowIndex, key, modifier) => {
  const p = await pointOf(page, rowIndex, key);
  await withKey(page, modifier, () => page.mouse.click(p.x, p.y));
  await waitIdle(page, 120);
};
const drag = async (page, from, to, modifier) => {
  const a = await pointOf(page, from[0], from[1]);
  const b = await pointOf(page, to[0], to[1]);
  await withKey(page, modifier, async () => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
  });
  await waitIdle(page, 150);
};
const clickRowHeader = async (page, rowIndex, modifier) => {
  const box = await page.locator(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-row-header-cell`).first().boundingBox();
  await withKey(page, modifier, () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2));
  await waitIdle(page, 120);
};
const clickHeader = async (page, key, modifier) => {
  const box = await page.locator(`.ssg-header-cell[data-ssg-col-key="${key}"]`).first().boundingBox();
  // 見出しの真ん中(右寄せの列は左端にホバーの操作が出るので避ける)。
  await withKey(page, modifier, () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2));
  await waitIdle(page, 150);
};
const rightClick = async (page, rowIndex, key) => {
  const p = await pointOf(page, rowIndex, key);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await waitIdle(page, 200);
};
const ranges = (page) => page.evaluate(() => window.__grid.getSelectionRanges());
const lastSelection = (page) => page.evaluate(() => window.__grid.getSelection());
const activeCell = (page) => page.evaluate(() => window.__grid.getActiveCell());
const colIndex = (page, key) => page.evaluate((k) => window.__grid.getColIndex(k), key);
const cellRange = (r0, c0, r1 = r0, c1 = c0) => ({ type: 'cell', range: { start: { row: r0, col: c0 }, end: { row: r1, col: c1 } } });
// selectRanges は最後の範囲のアクティブセルへスクロールする(selectRange と同じ)。top を渡すとその位置へ戻す。
const selectRanges = async (page, list, top) => {
  await page.evaluate((l) => window.__grid.selectRanges(l), list);
  await waitIdle(page, 150);
  if (top !== undefined) {
    await scrollTo(page, top);
    await waitIdle(page, 200);
  }
};
// 描いている選択の重ね(ペインごと)。extra = 足した範囲の印、border = 計算した枠の太さ。
const overlays = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.ssg-selection-overlay')].map((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        extra: el.classList.contains('ssg-selection-overlay--extra'),
        border: parseFloat(style.borderTopWidth) || 0,
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
    }),
  );
const selectedCells = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.ssg-body-cell[aria-selected="true"]')]
      .map((el) => `${el.closest('.ssg-body-row')?.getAttribute('data-row-index')}:${el.getAttribute('data-ssg-col-key')}`)
      .filter((key, index, list) => list.indexOf(key) === index)
      .sort(),
  );
const barChips = (page) =>
  page.evaluate(() => [...document.querySelectorAll('.ssg-bar--bottom .ssg-bar-chip')].map((el) => (el.textContent ?? '').trim()));
const barRange = async (page) => (await barChips(page)).find((t) => t.startsWith('範囲') || t.startsWith('Range')) ?? null;
const barSize = async (page) => (await barChips(page)).find((t) => / セル \/ | cells? \/ /.test(t)) ?? null;
const notice = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('.ssg-grid-notice');
    return el ? { text: (el.textContent ?? '').trim(), role: el.getAttribute('role') } : null;
  });
const waitNoticeGone = (page) => page.waitForFunction(() => document.querySelector('.ssg-grid-notice') === null, null, { timeout: 6000 }).catch(() => null);
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
const writeClipboard = (page, text) => page.evaluate((t) => navigator.clipboard.writeText(t), text).catch(() => null);
const rowsOf = (page, indexes, key) => page.evaluate(({ indexes, key }) => indexes.map((i) => window.__rows()[i][key]), { indexes, key });
const undo = async (page) => {
  await focusGrid(page);
  await page.keyboard.press('Control+z');
  await waitIdle(page, 200);
};
const press = async (page, key) => {
  await page.keyboard.press(key);
  await waitIdle(page, 150);
};
const copyKey = async (page) => {
  await press(page, 'Control+c');
  await waitIdle(page, 150);
};
const useMultiRange = (page, extra = {}) => page.evaluate((e) => window.__setProps({ multiRangeSelection: true, ...e }), extra);
const fakeMac = (page, on) =>
  page.evaluate((mac) => {
    if (mac) {
      window.__realPlatform ??= Object.getOwnPropertyDescriptor(Navigator.prototype, 'platform');
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
      Object.defineProperty(navigator, 'userAgentData', { value: { platform: 'macOS' }, configurable: true });
    } else {
      delete navigator.platform;
      delete navigator.userAgentData;
    }
  }, on);

// ── 足し方と見た目・下部バー ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=60', viewport: { width: 1400, height: 800 } });
  await useMultiRange(page, { enableRowSelection: false });
  await waitIdle(page, 200);
  const nameCol = await colIndex(page, 'name');
  const qtyCol = await colIndex(page, 'qty');
  const priceCol = await colIndex(page, 'price');

  await click(page, 0, 'name');
  await click(page, 3, 'qty', 'Control');
  let r = await ranges(page);
  check('Ctrl + クリック: 範囲を足す(2 つ。最後が押したセル)', r.length === 2 && JSON.stringify(r[1]) === JSON.stringify(cellRange(3, qtyCol)), r);
  const active = await activeCell(page);
  check('Ctrl + クリック: アクティブセルは足したセル', active?.row === 3 && active?.col === qtyCol, active);
  check('getSelection() は最後の範囲', JSON.stringify(await lastSelection(page)) === JSON.stringify(cellRange(3, qtyCol)), await lastSelection(page));

  await drag(page, [5, 'name'], [7, 'price'], 'Control');
  r = await ranges(page);
  check('Ctrl + ドラッグ: 引いた範囲を足す(3 つ目 = 6〜8 行 × name〜price)', r.length === 3 && JSON.stringify(r[2]) === JSON.stringify(cellRange(5, nameCol, 7, priceCol)), r);

  let ov = await overlays(page);
  const extras = ov.filter((o) => o.extra);
  const mains = ov.filter((o) => !o.extra);
  check('見た目: 足した範囲 2 つは .ssg-selection-overlay--extra、最後の範囲は今の枠(1 つ)', extras.length === 2 && mains.length === 1, ov);
  check('見た目: 足した範囲の枠は 1px、最後の範囲はそれより太い', extras.every((o) => o.border === 1) && mains.every((o) => o.border > 1), ov);
  const sel = await selectedCells(page);
  const expectedSel = ['0:name', '3:qty', '5:name', '5:qty', '5:price', '6:name', '6:qty', '6:price', '7:name', '7:qty', '7:price'].sort();
  check('読み上げ: すべての範囲のセルに aria-selected="true"(ほかのセルには付けない)', JSON.stringify(sel) === JSON.stringify(expectedSel), sel);

  const chip = await barRange(page);
  const size = await barSize(page);
  check('下部バー: 番地を足した順に「, 」でつなぐ(範囲 B1, C4, B6:D8)', chip === '範囲 B1, C4, B6:D8', chip);
  check('下部バー: すべての範囲の和の数(11 セル / 5 行)', size === '11 セル / 5 行', size);

  // 選んだ所の上の Ctrl + クリックはもう 1 つ足す(外さない)。重なりは塗りを重ねる(同じ位置に 2 つ)・数は 1 回。
  await click(page, 0, 'name', 'Control');
  r = await ranges(page);
  check('選んだ所の上の Ctrl + クリック: もう 1 つ足す(4 つ。外さない)', r.length === 4, r);
  ov = await overlays(page);
  const b1 = await cellBox(page, 0, 'name');
  const atB1 = ov.filter((o) => Math.abs(o.left - Math.round(b1.x)) <= 2 && Math.abs(o.top - Math.round(b1.y)) <= 2);
  check('重なり: 同じセルに重ねが 2 つ(塗りを重ねて濃くなる)', atB1.length === 2, { atB1, b1 });
  check('下部バー: 4 つ以上は「ほか N」(範囲 B1, C4, B6:D8 ほか 1)', (await barRange(page)) === '範囲 B1, C4, B6:D8 ほか 1', await barRange(page));
  check('下部バー: 重なったセルは 1 回だけ数える(11 セル / 5 行のまま)', (await barSize(page)) === '11 セル / 5 行', await barSize(page));
  await page.screenshot({ path: `${OUT}multi-range-${tag}-ranges.png` });

  // Shift + クリックと Shift + 矢印は最後の範囲だけを広げる。
  await click(page, 1, 'name');
  await click(page, 3, 'qty', 'Control');
  await click(page, 4, 'price', 'Shift');
  r = await ranges(page);
  check('Shift + クリック: 最後の範囲だけを広げる(足した範囲は残す)', r.length === 2 && JSON.stringify(r[0]) === JSON.stringify(cellRange(1, nameCol)) && JSON.stringify(r[1]) === JSON.stringify(cellRange(3, qtyCol, 4, priceCol)), r);
  await press(page, 'Shift+ArrowDown');
  r = await ranges(page);
  check('Shift + ↓: 最後の範囲だけを広げる', r.length === 2 && r[1].range.end.row === 5 && JSON.stringify(r[0]) === JSON.stringify(cellRange(1, nameCol)), r);

  // フィルハンドルは最後の範囲の右下。
  await page.evaluate(() => window.__setProps({ fillHandle: true }));
  await waitIdle(page, 200);
  const handle = await page.locator('.ssg-fill-handle').first().boundingBox().catch(() => null);
  const corner = await cellBox(page, 5, 'price');
  check(
    'フィルハンドル: 最後の範囲の右下にだけ出す',
    handle !== null && Math.abs(handle.x + handle.width / 2 - (corner.x + corner.width)) <= 6 && Math.abs(handle.y + handle.height / 2 - (corner.y + corner.height)) <= 6 && (await page.locator('.ssg-fill-handle').count()) === 1,
    { handle, corner },
  );
  await page.evaluate(() => window.__setProps({ fillHandle: false }));

  // 行番号・列見出しの Ctrl + クリックで行・列の範囲を足す。
  await click(page, 2, 'name');
  await clickRowHeader(page, 4, 'Control');
  r = await ranges(page);
  check('行番号の Ctrl + クリック: 行の範囲を足す', r.length === 2 && r[1].type === 'row' && r[1].startRow === 4 && r[1].endRow === 4, r);
  await clickHeader(page, 'price', 'Control');
  r = await ranges(page);
  check('列見出しの Ctrl + クリック: 列の範囲を足す', r.length === 3 && r[2].type === 'col' && r[2].startCol === priceCol, r);
  check('行と列の範囲: 下部バーの番地(B3, 5:5, D:D)', (await barRange(page)) === '範囲 B3, 5:5, D:D', await barRange(page));
  // 列見出しの Ctrl + Shift + クリックは足さない(並べ替えの無い表では押した列だけ = 1.18.0 の Shift と同じ)。
  await page.evaluate(() => window.__setProps({ enableSorting: false }));
  await waitIdle(page, 150);
  await clickHeader(page, 'category', 'Control');
  await page.keyboard.down('Shift');
  await clickHeader(page, 'date', 'Control');
  await page.keyboard.up('Shift');
  r = await ranges(page);
  const dateCol = await colIndex(page, 'date');
  check('列見出しの Ctrl + Shift + クリック: 範囲を足さない', r.length === 1 && r[0].type === 'col' && r[0].startCol === dateCol, r);
  await page.evaluate(() => window.__setProps({ enableSorting: undefined }));
  await waitIdle(page, 150);

  // 外れ方: クリック・矢印・Ctrl+A・Esc。
  await click(page, 1, 'name');
  await click(page, 3, 'name', 'Control');
  await click(page, 5, 'name');
  check('普通のクリック: 1 つの範囲に戻る', (await ranges(page)).length === 1, await ranges(page));
  await click(page, 3, 'name', 'Control');
  await press(page, 'ArrowRight');
  r = await ranges(page);
  check('矢印キー: 動いた先の 1 セルに戻る', r.length === 1 && r[0].type === 'cell' && r[0].range.start.row === 3 && r[0].range.start.col === qtyCol, r);
  await click(page, 6, 'name', 'Control');
  await press(page, 'Control+a');
  r = await ranges(page);
  check('Ctrl+A: 表全体の 1 つの範囲', r.length === 1, r);
  await click(page, 1, 'name');
  await click(page, 3, 'name', 'Control');
  await press(page, 'Escape');
  r = await ranges(page);
  check('Esc: すべての範囲を外す', r.length === 0 && (await overlays(page)).length === 0, { r, ov: await overlays(page) });

  // Mac: ⌘ + クリックで足し、Ctrl + クリック(右クリック)は範囲を変えない。
  await fakeMac(page, true);
  await click(page, 1, 'name');
  await click(page, 3, 'qty', 'Meta');
  r = await ranges(page);
  check('Mac: ⌘ + クリックで範囲を足す', r.length === 2, r);
  await click(page, 6, 'price', 'Control');
  const afterCtrl = await ranges(page);
  check('Mac: Ctrl + クリック(右クリック)は範囲を変えない', JSON.stringify(afterCtrl) === JSON.stringify(r), { before: r, after: afterCtrl });
  await press(page, 'Escape');
  await page.evaluate(() => document.querySelector('.ssg-menu-panel') && document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
  await fakeMac(page, false);
  await waitIdle(page, 150);

  // 縦のスクロール: 見えない範囲は描かず、戻ると描く。固定列をまたぐ範囲は両方のペイン。
  await selectRanges(page, [cellRange(1, 0, 2, nameCol), cellRange(45, qtyCol, 46, qtyCol)], 0);
  ov = await overlays(page);
  check('固定列をまたぐ範囲: 左のペインと中央のペインに 1 つずつ(足した範囲の印)', ov.filter((o) => o.extra).length === 2, ov);
  await scrollTo(page, 45 * 32);
  await waitIdle(page, 300);
  ov = await overlays(page);
  const q45 = await cellBox(page, 45, 'qty').catch(() => null);
  check('縦のスクロール: 下の範囲を描く(最後の範囲の枠がそのセルに重なる)', q45 !== null && ov.some((o) => !o.extra && Math.abs(o.top - Math.round(q45.y)) <= 2), { ov, q45 });
  await scrollTo(page, 0);
  await waitIdle(page, 300);
  ov = await overlays(page);
  check('縦のスクロール: 上へ戻ると足した範囲も描く', ov.filter((o) => o.extra).length === 2, ov);

  // ハンドル: 100 まで(古い方から外す)。
  await page.evaluate(() => window.__grid.selectRanges(Array.from({ length: 120 }, (_, i) => ({ type: 'cell', range: { start: { row: i % 50, col: 1 + (i % 3) }, end: { row: i % 50, col: 1 + (i % 3) } } }))));
  await waitIdle(page, 300);
  r = await ranges(page);
  check('selectRanges: 範囲は 100 まで(古い方から外す)', r.length === 100 && r[0].range.start.row === 20 % 50, r.length);
  await scrollTo(page, 0);
  await page.evaluate(() => window.__grid.selectRanges([]));
  await waitIdle(page, 150);
  check('selectRanges([]): 選択を外す', (await ranges(page)).length === 0);

  // prop を外すと足した範囲も外れ、Ctrl + クリックは足さない(1.18.0 と同じ)。
  await click(page, 1, 'name');
  await click(page, 3, 'name', 'Control');
  await page.evaluate(() => window.__setProps({ multiRangeSelection: false }));
  await waitIdle(page, 200);
  r = await ranges(page);
  check('prop を外す: 足した範囲が外れる', r.length === 1 && (await overlays(page)).every((o) => !o.extra), r);
  await click(page, 6, 'name', 'Control');
  r = await ranges(page);
  check('prop なし: Ctrl + クリックは足さない', r.length === 1, r);
  await page.evaluate(() => window.__grid.selectRanges([{ type: 'cell', range: { start: { row: 1, col: 1 }, end: { row: 1, col: 1 } } }, { type: 'cell', range: { start: { row: 4, col: 1 }, end: { row: 4, col: 1 } } }]));
  await waitIdle(page, 200);
  r = await ranges(page);
  check('prop なし: selectRanges は最後の範囲だけ(開発時に警告)', r.length === 1 && r[0].range.start.row === 4 && pageErrors.some((e) => e.includes('selectRanges')), { r, warned: pageErrors.filter((e) => e.includes('selectRanges')) });

  check('ページのエラーなし(足し方)', unexpectedPageErrors(pageErrors, ['selectRanges']).length === 0, pageErrors);
  await close();
}

// ── すべての範囲に効くもの・コピー ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=60', viewport: { width: 1400, height: 800 } });
  await useMultiRange(page, { enableRowSelection: false });
  await waitIdle(page, 200);
  const nameCol = await colIndex(page, 'name');
  const qtyCol = await colIndex(page, 'qty');
  const priceCol = await colIndex(page, 'price');
  const noteCol = await colIndex(page, 'note');

  // 集計: 数の列で重なりを 1 回。
  await selectRanges(page, [cellRange(0, qtyCol, 2, qtyCol), cellRange(4, qtyCol), cellRange(1, qtyCol)]);
  const qty = (await rowsOf(page, [0, 1, 2, 4], 'qty')).map((v) => (typeof v === 'number' ? v : 0));
  const sumChip = (await barChips(page)).find((t) => t.startsWith('合計'));
  const sum = sumChip ? Number(sumChip.replace(/^合計:\s*/, '').replace(/[,\s]/g, '')) : null;
  check('集計: すべての範囲の和(重なったセルは 1 回)', sum === qty.reduce((a, b) => a + b, 0), { sumChip, qty });

  // Delete: すべての範囲を消し、元に戻す 1 回で戻す。
  await selectRanges(page, [cellRange(0, noteCol, 1, noteCol), cellRange(5, nameCol), cellRange(8, noteCol)]);
  const beforeDel = { note: await rowsOf(page, [0, 1, 8], 'note'), name: await rowsOf(page, [5], 'name') };
  await focusGrid(page);
  await press(page, 'Delete');
  const afterDel = { note: await rowsOf(page, [0, 1, 8], 'note'), name: await rowsOf(page, [5], 'name') };
  check('Delete: すべての範囲のセルを消す', [...afterDel.note, ...afterDel.name].every((v) => v === '' || v === null), afterDel);
  check('Delete: 範囲は残る', (await ranges(page)).length === 3, await ranges(page));
  await undo(page);
  const undone = { note: await rowsOf(page, [0, 1, 8], 'note'), name: await rowsOf(page, [5], 'name') };
  check('Delete: 元に戻す 1 回で全部戻る', JSON.stringify(undone) === JSON.stringify(beforeDel), { undone, beforeDel });
  check('元に戻す: 範囲も戻る(3 つ)', (await ranges(page)).length === 3, await ranges(page));

  // コピー: 行がそろう → 左から列をつなぐ(間の列は出さない)。
  await selectRanges(page, [cellRange(2, nameCol, 3, nameCol), cellRange(2, priceCol, 3, priceCol)]);
  await focusGrid(page);
  await copyKey(page);
  const sameRows = await clipboard(page);
  check('コピー: 行がそろう範囲は左から列をつなぐ(name と price。間の qty は出さない)', sameRows !== null && sameRows.split(/\r?\n/).filter(Boolean).length === 2 && sameRows.split(/\r?\n/)[0].split('\t').length === 2 && sameRows.startsWith('item-000003\t'), sameRows);
  // 列がそろう → 上から行をつなぐ。
  await selectRanges(page, [cellRange(6, nameCol), cellRange(1, nameCol)]);
  await focusGrid(page);
  await copyKey(page);
  const sameCols = await clipboard(page);
  check('コピー: 列がそろう範囲は上から行をつなぐ(足した順ではなく表の順)', sameCols?.replace(/\r?\n$/, '').split(/\r?\n/).join('|') === 'item-000002|item-000007', sameCols);
  // つなげない(行も列もそろわない)→ 案内だけ・クリップボードは変えない。
  await writeClipboard(page, 'BEFORE');
  await selectRanges(page, [cellRange(1, nameCol), cellRange(4, qtyCol)]);
  await focusGrid(page);
  await copyKey(page);
  let n = await notice(page);
  check('コピー: つなげない範囲は案内(複数の範囲ではコピーできません)', n?.text === '複数の範囲ではコピーできません', n);
  check('コピー: つなげないときはクリップボードを変えない', (await clipboard(page)) === 'BEFORE', await clipboard(page));
  const cellB = await cellBox(page, 4, 'qty');
  const noticeBox = await page.locator('.ssg-grid-notice').first().boundingBox().catch(() => null);
  check('案内: アクティブセルの近く(下か上)', noticeBox !== null && (Math.abs(noticeBox.y - (cellB.y + cellB.height)) < 40 || Math.abs(noticeBox.y + noticeBox.height - cellB.y) < 40), { noticeBox, cellB });
  await page.screenshot({ path: `${OUT}multi-range-${tag}-notice.png` });
  await waitNoticeGone(page);
  // 重なる範囲・同じ範囲 2 つはつながない。
  await selectRanges(page, [cellRange(1, nameCol, 2, nameCol), cellRange(2, nameCol, 3, nameCol)]);
  await focusGrid(page);
  await copyKey(page);
  n = await notice(page);
  check('コピー: 重なる範囲はつながない(案内)', n?.text === '複数の範囲ではコピーできません', n);
  await waitNoticeGone(page);
  // 切り取りは案内だけ(値は消さない)。
  await selectRanges(page, [cellRange(1, nameCol), cellRange(3, nameCol)]);
  await focusGrid(page);
  await press(page, 'Control+x');
  n = await notice(page);
  const cutRows = await rowsOf(page, [1, 3], 'name');
  check('切り取り: 案内だけ(複数の範囲では切り取りできません)・値は残る', n?.text === '複数の範囲では切り取りできません' && cutRows[0] === 'item-000002' && cutRows[1] === 'item-000004', { n, cutRows });
  await waitNoticeGone(page);

  // 貼り付け: 1 つのセルのコピーはすべての範囲を埋める(元に戻す 1 回)。
  await selectRanges(page, [cellRange(10, noteCol, 11, noteCol), cellRange(14, nameCol)]);
  await focusGrid(page);
  await pasteText(page, 'ZZ');
  await waitIdle(page, 250);
  const pasted = { note: await rowsOf(page, [10, 11], 'note'), name: await rowsOf(page, [14], 'name') };
  check('貼り付け: 1 つのセルはすべての範囲を埋める', [...pasted.note, ...pasted.name].every((v) => v === 'ZZ'), pasted);
  await undo(page);
  const pasteUndone = { note: await rowsOf(page, [10, 11], 'note'), name: await rowsOf(page, [14], 'name') };
  check('貼り付け: 元に戻す 1 回で全部戻る', pasteUndone.name[0] === 'item-000015' && pasteUndone.note.every((v) => v !== 'ZZ'), pasteUndone);
  // 2 つ以上のセルは案内だけ。
  await focusGrid(page);
  await pasteText(page, 'A\tB');
  await waitIdle(page, 250);
  n = await notice(page);
  check('貼り付け: 2 つ以上のセルは案内だけ(複数の範囲には 1 つのセルだけ貼り付けられます)', n?.text === '複数の範囲には 1 つのセルだけ貼り付けられます' && (await rowsOf(page, [14], 'name'))[0] === 'item-000015', n);
  await waitNoticeGone(page);

  // Ctrl+Enter(excelShortcuts): 打った値をすべての範囲へ。
  await page.evaluate(() => window.__setProps({ excelShortcuts: true }));
  await waitIdle(page, 150);
  await selectRanges(page, [cellRange(20, noteCol), cellRange(22, noteCol, 23, noteCol)]);
  await focusGrid(page);
  await page.keyboard.type('KK');
  await waitIdle(page, 150);
  await press(page, 'Control+Enter');
  await waitIdle(page, 200);
  const filled = await rowsOf(page, [20, 22, 23], 'note');
  check('Ctrl+Enter: 打った値をすべての範囲へ書く', filled.every((v) => v === 'KK'), filled);
  await page.evaluate(() => window.__setProps({ excelShortcuts: undefined }));

  // 右クリックの標準の項目: 範囲の中で開くとすべての範囲。外ではそのセルだけ(範囲は残す)。
  await page.evaluate(() => window.__setProps({ enableContextMenu: 'standard', getContextMenuItems: undefined }));
  await waitIdle(page, 150);
  await selectRanges(page, [cellRange(1, noteCol), cellRange(3, nameCol)], 0);
  await rightClick(page, 1, 'note');
  const menuState = await page.evaluate(() =>
    [...document.querySelectorAll('.ssg-menu-panel [role="menuitem"]')].map((el) => ({
      label: (el.querySelector('.ssg-menu-label')?.textContent ?? '').trim(),
      disabled: el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true',
    })),
  );
  const insert = menuState.filter((e) => e.label.includes('行を挿入'));
  check('右クリック(範囲の中): 行の挿入は押せない形', insert.length === 2 && insert.every((e) => e.disabled), menuState);
  await page.evaluate(() => {
    const item = [...document.querySelectorAll('.ssg-menu-panel [role="menuitem"]')].find((el) => (el.querySelector('.ssg-menu-label')?.textContent ?? '').trim() === '内容を消す');
    item?.click();
  });
  await waitIdle(page, 250);
  const menuCleared = { note: await rowsOf(page, [1], 'note'), name: await rowsOf(page, [3], 'name') };
  check('右クリック「内容を消す」: すべての範囲', menuCleared.note[0] === '' && menuCleared.name[0] === '', menuCleared);
  await rightClick(page, 6, 'name');
  await page.evaluate(() => {
    const item = [...document.querySelectorAll('.ssg-menu-panel [role="menuitem"]')].find((el) => (el.querySelector('.ssg-menu-label')?.textContent ?? '').trim() === 'コピー');
    item?.click();
  });
  await waitIdle(page, 250);
  check('右クリック(範囲の外): そのセルだけ・範囲は残す', (await clipboard(page)) === 'item-000007' && (await ranges(page)).length === 2, { clip: await clipboard(page), ranges: await ranges(page) });

  // 検索と置換の「選んだ範囲だけ」: 範囲ごとに薄い色。
  await page.evaluate(() => window.__setProps({ find: { replace: true } }));
  await waitIdle(page, 150);
  await selectRanges(page, [cellRange(1, nameCol, 2, nameCol), cellRange(5, nameCol, 6, nameCol)], 0);
  await focusGrid(page);
  await press(page, 'Control+h');
  await waitIdle(page, 300);
  const scopeToggled = await page.evaluate(() => {
    const box = [...document.querySelectorAll('.ssg-find-bar input[type="checkbox"]')].find((el) => (el.closest('label')?.textContent ?? '').includes('選んだ範囲'));
    if (!box) return false;
    if (!box.checked) box.click();
    return true;
  });
  await waitIdle(page, 300);
  const scopeCount = await page.locator('.ssg-find-scope-overlay').count();
  await page.keyboard.type('item-00000');
  await waitIdle(page, 600);
  const findCount = await page.evaluate(() => (document.querySelector('.ssg-find-bar')?.textContent ?? '').match(/(\d+)\s*件|\/\s*(\d+)/)?.slice(1).find(Boolean) ?? null);
  check('検索の「選んだ範囲だけ」: 範囲ごとに薄い色(2 つ)', scopeToggled && scopeCount === 2, { scopeToggled, scopeCount });
  check('検索の「選んだ範囲だけ」: 当たりはすべての範囲の中だけ(4 件)', findCount === '4', findCount);
  await press(page, 'Escape');

  check('ページのエラーなし(すべての範囲)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ── 並べ替え・ページ送り・英語 ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=60', viewport: { width: 1400, height: 800 } });
  await useMultiRange(page, { enableRowSelection: false });
  await waitIdle(page, 200);
  const nameCol = await colIndex(page, 'name');
  await selectRanges(page, [cellRange(1, nameCol), cellRange(3, nameCol)]);
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
  await waitIdle(page, 300);
  check('並べ替え: 最後の範囲だけが残る', (await ranges(page)).length === 1, await ranges(page));

  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await page.evaluate(() => window.__setProps({ pagination: { pageSize: 20 } }));
  await waitIdle(page, 300);
  const priceCol = await colIndex(page, 'price');
  await clickHeader(page, 'name');
  await clickHeader(page, 'price', 'Control');
  check('ページ送り: 列の範囲 2 つの数はページの中の行(40 セル / 20 行)', (await barSize(page)) === '40 セル / 20 行', await barSize(page));
  await selectRanges(page, [cellRange(1, nameCol), cellRange(4, priceCol)]);
  await page.evaluate(() => window.__grid.setPage(1));
  await waitIdle(page, 300);
  const r = await ranges(page);
  check('ページ替え: 足した範囲は外れる(アクティブセルの 1 セル)', r.length <= 1 && (await overlays(page)).every((o) => !o.extra), r);
  await page.evaluate(() => window.__setProps({ pagination: undefined }));
  await waitIdle(page, 200);

  check('ページのエラーなし(並べ替え・ページ)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ── 英語(?lang=en)とダーク ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=40&lang=en', viewport: { width: 1400, height: 800 } });
  await useMultiRange(page, { enableRowSelection: false, theme: 'dark' });
  await waitIdle(page, 200);
  const nameCol = await colIndex(page, 'name');
  const qtyCol = await colIndex(page, 'qty');
  await selectRanges(page, [cellRange(1, nameCol), cellRange(4, qtyCol), cellRange(6, nameCol), cellRange(8, nameCol)]);
  const chip = (await barChips(page)).find((t) => t.startsWith('Range'));
  check('英語: 下部バーの「+N more」(Range B2, C5, B7 +1 more)', chip === 'Range B2, C5, B7 +1 more', chip);
  await focusGrid(page);
  await copyKey(page);
  const n = await notice(page);
  check('英語: コピーできない案内が英語', n !== null && !/[　-ヿ一-鿿]/.test(n.text), n);
  await page.screenshot({ path: `${OUT}multi-range-${tag}-dark.png` });
  check('ページのエラーなし(英語)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

void SUPPORTS;
summary();