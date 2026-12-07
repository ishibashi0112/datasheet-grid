// 追加(1.18.0): 右クリックの標準の項目(enableContextMenu="standard")と、画面で書けるメモ(cellNotes / onCellNotesChange)の
//   実ブラウザでの確かめ。?s=basic に __setProps で enableContextMenu="standard"(getContextMenuItems は外す)とメモを渡す。
//   メニュー: 並び・区切り・キーの表示(aria-hidden + aria-keyshortcuts。Mac の記号)/ コピー・切り取り・貼り付け・内容を消すは
//   範囲の中なら範囲、外ならそのセルだけ(選択は変えない)/ 貼り付けを断られたら案内 / 行の挿入と削除(数・元に戻す 1 回・足した行へ)/
//   「値」で絞り込む・並び替え / 行番号のメニュー / 読み取り専用・読み込み中 / Shift+F10 / 自分の項目と混ぜる / 行のグループ化。
//   メモ: 印とツールチップ / 右クリックと Shift+F2 で開く画面(置き場所・フォーカス・読み上げの名前)/ Ctrl+Enter・Esc・外を押す・
//   表のスクロール・ページのスクロール(閉じない)/ 削除 / 見るだけ / 元に戻すに入らない / 並べ替えに付いていく / openCellNote /
//   getExportData の notes。React 版と Solid 版(SSG_AUDIT_FRAMEWORK=solid)の両方で回す。スクリーンショットは .out/menu-notes-*.png。
import { open, check, skip, summary, OUT, FRAMEWORK, BROWSER, SUPPORTS, unexpectedPageErrors, waitIdle, focusGrid, scrollTo } from './pw.mjs';

const tag = `${FRAMEWORK}-${BROWSER}`;

const cellBox = async (page, rowIndex, key) =>
  page.locator(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`).first().boundingBox();
const rightClick = async (page, rowIndex, key) => {
  const box = await cellBox(page, rowIndex, key);
  await page.mouse.click(box.x + Math.min(box.width / 2, 30), box.y + box.height / 2, { button: 'right' });
  await waitIdle(page, 200);
};
const leftClick = async (page, rowIndex, key, modifiers) => {
  const box = await cellBox(page, rowIndex, key);
  await page.mouse.click(box.x + Math.min(box.width / 2, 30), box.y + box.height / 2, modifiers ? { modifiers } : {});
  await waitIdle(page, 120);
};
const rightClickRowHeader = async (page, rowIndex) => {
  const box = await page.locator(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-row-header-cell`).first().boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  await waitIdle(page, 200);
};
// 開いているメニューの項目(名前・キー・押せるか・aria)。
const menu = (page) =>
  page.evaluate(() => {
    const panel = document.querySelector('.ssg-menu-panel[role="menu"]');
    if (!panel) return null;
    const entries = [...panel.children].map((child) => {
      const item = child.matches('[role="menuitem"]') ? child : child.querySelector('[role="menuitem"]');
      if (!item) return child.matches('[role="separator"]') || child.querySelector('[role="separator"]') ? { sep: true } : { other: true };
      const shortcut = item.querySelector('.ssg-menu-shortcut');
      return {
        label: (item.querySelector('.ssg-menu-label')?.textContent ?? '').trim(),
        shortcut: shortcut ? (shortcut.textContent ?? '').trim() : null,
        shortcutHidden: shortcut ? shortcut.getAttribute('aria-hidden') === 'true' : null,
        keys: item.getAttribute('aria-keyshortcuts'),
        disabled: item.hasAttribute('disabled') || item.getAttribute('aria-disabled') === 'true',
        danger: item.classList.contains('ssg-menu-item--danger'),
      };
    });
    return { name: panel.getAttribute('aria-label'), entries, labels: entries.filter((e) => e.label !== undefined).map((e) => e.label) };
  });
const pickItem = async (page, label) => {
  const ok = await page.evaluate((text) => {
    const item = [...document.querySelectorAll('.ssg-menu-panel [role="menuitem"]')].find(
      (el) => (el.querySelector('.ssg-menu-label')?.textContent ?? '').trim() === text,
    );
    if (!item) return false;
    item.click();
    return true;
  }, label);
  await waitIdle(page, 250);
  return ok;
};
const closeMenu = async (page) => {
  await page.keyboard.press('Escape');
  await waitIdle(page, 120);
};
const rowsNow = (page) => page.evaluate(() => window.__rows().map((row) => ({ id: row.id, name: row.name, qty: row.qty })));
const colIndex = (page, key) => page.evaluate((k) => window.__grid.getColIndex(k), key);
const activeCell = (page) => page.evaluate(() => window.__grid.getActiveCell());
const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
const writeClipboard = (page, text) => page.evaluate((t) => navigator.clipboard.writeText(t), text).catch(() => null);
const cellTextOf = (page, rowIndex, key) =>
  page.evaluate(
    ({ rowIndex, key }) =>
      (document.querySelector(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`)?.textContent ?? '').trim(),
    { rowIndex, key },
  );
const undo = async (page) => {
  await focusGrid(page);
  await page.keyboard.press('Control+z');
  await waitIdle(page, 200);
};

// メモ: ページの中で配列を持ち、変わったら __setProps で渡し直す(利用側の useState と同じ)。
const setupNotes = (page, notes, { writable = true } = {}) =>
  page.evaluate(
    ({ notes, writable }) => {
      window.__notes = notes;
      window.__noteChanges = [];
      const onCellNotesChange = (next, change) => {
        window.__notes = next;
        window.__noteChanges.push(change);
        window.__setProps({ cellNotes: next });
      };
      window.__setProps({ cellNotes: notes, onCellNotesChange: writable ? onCellNotesChange : undefined });
    },
    { notes, writable },
  );
const noteChanges = (page) => page.evaluate(() => window.__noteChanges.map((c) => ({ type: c.type, rowKey: c.rowKey, columnKey: c.columnKey, text: c.note?.text ?? null })));
const editor = (page) =>
  page.evaluate(() => {
    const panel = document.querySelector('.ssg-note-editor');
    if (!panel) return null;
    const input = panel.querySelector('textarea');
    const rect = panel.getBoundingClientRect();
    const describedBy = input?.getAttribute('aria-describedby');
    return {
      role: panel.getAttribute('role'),
      name: panel.getAttribute('aria-label'),
      value: input?.value ?? null,
      readOnly: input?.readOnly ?? null,
      focused: document.activeElement === input,
      inputName: input?.getAttribute('aria-label') ?? null,
      description: describedBy ? (document.getElementById(describedBy)?.textContent ?? '').trim() : null,
      buttons: [...panel.querySelectorAll('button')].map((b) => (b.textContent ?? '').trim()),
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      right: Math.round(rect.right),
      bottom: Math.round(rect.bottom),
    };
  });
const typeInEditor = async (page, text, { clear = false } = {}) => {
  if (clear) {
    await page.evaluate(() => {
      const input = document.querySelector('.ssg-note-editor textarea');
      input.select();
    });
    await page.keyboard.press('Backspace');
  }
  await page.keyboard.type(text);
  await waitIdle(page, 80);
};
const hasNoteMark = (page, rowIndex, key) =>
  page.evaluate(
    ({ rowIndex, key }) =>
      document
        .querySelector(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`)
        ?.classList.contains('ssg-body-cell--has-note') ?? null,
    { rowIndex, key },
  );
const tooltipOf = (page, rowIndex, key) =>
  page.evaluate(
    ({ rowIndex, key }) =>
      document
        .querySelector(`.ssg-body-row[data-row-index="${rowIndex}"] .ssg-body-cell[data-ssg-col-key="${key}"]`)
        ?.getAttribute('data-ssg-tooltip') ?? null,
    { rowIndex, key },
  );

// ページの中で渡す(WebDriver の evaluate は引数を JSON で送るので、undefined の項目が消えて getContextMenuItems を外せない)。
const useStandardMenu = (page) =>
  page.evaluate(() => window.__setProps({ enableContextMenu: 'standard', getContextMenuItems: undefined, enableRowSelection: false }));

// ── メニュー: 並び・キーの表示・コピー / 切り取り / 貼り付け / 内容を消す ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=60', viewport: { width: 1400, height: 800 } });
  await useStandardMenu(page);
  await waitIdle(page, 200);

  await rightClick(page, 2, 'name');
  const m = await menu(page);
  check('メニュー: セルの右クリックで「セルのメニュー」', m?.name === 'セルのメニュー', m?.name);
  check(
    'メニュー: 標準の項目の並び(切り取り〜降順で並び替え。メモの機能を使わない表はメモを出さない)',
    JSON.stringify(m?.labels) ===
      JSON.stringify(['切り取り', 'コピー', '貼り付け', '上に行を挿入', '下に行を挿入', '行を削除', '内容を消す', '「item-000003」で絞り込む', '昇順で並び替え', '降順で並び替え']),
    m?.labels,
  );
  const seps = m?.entries.filter((e) => e.sep).length;
  check('メニュー: 区切りは 2 つ(メモの項目が無い所の続いた区切りは詰める)', seps === 2, m?.entries.map((e) => (e.sep ? '|' : e.label)));
  const byLabel = (label) => m?.entries.find((e) => e.label === label);
  check(
    'メニュー: キーの表示は Ctrl+X / Ctrl+C / Ctrl+V / Delete(読み上げの名前に入れない aria-hidden と aria-keyshortcuts)',
    byLabel('切り取り')?.shortcut === 'Ctrl+X' &&
      byLabel('コピー')?.keys === 'Control+C' &&
      byLabel('貼り付け')?.shortcut === 'Ctrl+V' &&
      byLabel('内容を消す')?.keys === 'Delete' &&
      ['切り取り', 'コピー', '貼り付け', '内容を消す'].every((label) => byLabel(label)?.shortcutHidden === true) &&
      byLabel('上に行を挿入')?.keys === null,
    m?.entries,
  );
  check('メニュー: 行を削除は赤(danger)', byLabel('行を削除')?.danger === true, byLabel('行を削除'));
  if (BROWSER === 'chromium') {
    const named = await page.getByRole('menuitem', { name: 'コピー', exact: true }).count();
    check('メニュー: 読み上げの名前は項目の名前だけ(getByRole の name: コピー で取れる)', named === 1, named);
  } else {
    skip('メニュー: 読み上げの名前は項目の名前だけ', 'getByRole は Playwright の Chromium だけで確かめる');
  }
  await page.screenshot({ path: `${OUT}menu-notes-${tag}-menu.png` });

  // コピー: 範囲の外を右クリックすると、そのセルだけ(選択は変えない)。
  await closeMenu(page);
  await leftClick(page, 0, 'name');
  await page.keyboard.down('Shift');
  await leftClick(page, 1, 'qty');
  await page.keyboard.up('Shift');
  const before = await page.evaluate(() => window.__grid.getSelection());
  await rightClick(page, 5, 'name');
  await pickItem(page, 'コピー');
  const one = await clipboard(page);
  const after = await page.evaluate(() => window.__grid.getSelection());
  check('コピー: 範囲の外を右クリックしたらそのセルだけ(item-000006)', one === 'item-000006', one);
  check('コピー: 選択は変えない', JSON.stringify(before) === JSON.stringify(after), { before, after });
  // 範囲の中を右クリックすると範囲。
  await rightClick(page, 1, 'name');
  await pickItem(page, 'コピー');
  const range = await clipboard(page);
  check('コピー: 範囲の中を右クリックしたら範囲(2 行 × 2 列)', range !== null && range.split(/\r?\n/).filter(Boolean).length === 2 && range.includes('\t'), range);

  // 切り取り → 別のセルで貼り付け: 元が空になり、元に戻す 1 回で両方戻る。
  await leftClick(page, 4, 'name');
  await rightClick(page, 4, 'name');
  await pickItem(page, '切り取り');
  await leftClick(page, 6, 'note');
  await rightClick(page, 6, 'note');
  await pickItem(page, '貼り付け');
  await waitIdle(page, 300);
  const cutRows = await page.evaluate(() => ({ src: window.__rows()[4].name, dst: window.__rows()[6].note }));
  check('切り取り → 貼り付け: 貼った先に値・元は空', cutRows.dst === 'item-000005' && cutRows.src === '', cutRows);
  await undo(page);
  const undone = await page.evaluate(() => ({ src: window.__rows()[4].name, dst: window.__rows()[6].note }));
  check('切り取り → 貼り付け: 元に戻す 1 回で両方戻る', undone.src === 'item-000005' && undone.dst !== 'item-000005', undone);

  // 貼り付けを断られた(readText が失敗)ら、セルの近くに案内を出す。
  await page.evaluate(() => {
    window.__realReadText = navigator.clipboard.readText;
    navigator.clipboard.readText = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
  });
  await rightClick(page, 3, 'qty');
  await pickItem(page, '貼り付け');
  await waitIdle(page, 300);
  const notice = await page.evaluate(() => {
    const el = document.querySelector('.ssg-grid-notice');
    const cell = document.querySelector('.ssg-body-row[data-row-index="3"] .ssg-body-cell[data-ssg-col-key="qty"]');
    if (!el || !cell) return null;
    const a = el.getBoundingClientRect();
    const b = cell.getBoundingClientRect();
    return { text: (el.textContent ?? '').trim(), near: Math.abs(a.top - b.bottom) < 40 || Math.abs(a.bottom - b.top) < 40, role: el.getAttribute('role') };
  });
  check('貼り付け: 読めなかったらセルの近くに案内(Ctrl+V を案内)', notice !== null && notice.text.includes('Ctrl+V') && notice.near, notice);
  // 追加(1.18.0 の点検 P1 = MN2-01 / MN4-01): 案内のとおりに Ctrl+V を押すと右クリックしたセルへ貼る(対象を選んでから案内)。
  const pasteTarget = await activeCell(page);
  const qtyColForPaste = await colIndex(page, 'qty');
  check('貼り付け: 読めなかったら右クリックしたセルを選ぶ(案内の Ctrl+V がそこへ貼る)', pasteTarget?.row === 3 && pasteTarget?.col === qtyColForPaste, { pasteTarget, qtyColForPaste });
  await page.evaluate(() => {
    navigator.clipboard.readText = window.__realReadText;
  });

  // 内容を消す: 範囲の中なら範囲。元に戻す 1 回。
  await leftClick(page, 6, 'name');
  await page.keyboard.down('Shift');
  await leftClick(page, 7, 'name');
  await page.keyboard.up('Shift');
  await rightClick(page, 7, 'name');
  await pickItem(page, '内容を消す');
  const cleared = await page.evaluate(() => [window.__rows()[6].name, window.__rows()[7].name]);
  check('内容を消す: 範囲の 2 セルを消す', cleared.every((v) => v === '' || v === null), cleared);
  await undo(page);
  const restored = await page.evaluate(() => [window.__rows()[6].name, window.__rows()[7].name]);
  check('内容を消す: 元に戻す 1 回で戻る', restored[0] === 'item-000007' && restored[1] === 'item-000008', restored);

  // 実際のクリップボード(Chromium): OS のクリップボードの文字をメニューで貼る。
  if (SUPPORTS.clipboardSeed) {
    await writeClipboard(page, '外から');
    await rightClick(page, 3, 'name');
    await pickItem(page, '貼り付け');
    await waitIdle(page, 300);
    const pasted = await page.evaluate(() => window.__rows()[3].name);
    check('貼り付け: クリップボードの文字をメニューで貼る(Chromium の本物のクリップボード)', pasted === '外から', pasted);
  } else {
    skip('貼り付け: 本物のクリップボードの文字をメニューで貼る', 'テストから OS のクリップボードへ書けない');
  }
  check('ページのエラーなし(メニュー)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ── メニュー: 行の挿入と削除・絞り込み・並び替え・行番号・読み取り専用・読み込み中・Shift+F10・自分の項目・Mac ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=40', viewport: { width: 1400, height: 800 } });
  await useStandardMenu(page);
  await waitIdle(page, 200);
  const nameCol = await colIndex(page, 'name');

  // 下に行を挿入(1 行)。足した行のセルがアクティブ。
  await leftClick(page, 4, 'name');
  await rightClick(page, 4, 'name');
  await pickItem(page, '下に行を挿入');
  await waitIdle(page, 300);
  let rows = await rowsNow(page);
  const active = await activeCell(page);
  check('行の挿入: 下に 1 行(41 行・5 行目が空の名前)', rows.length === 41 && rows[5].name === '' && rows[4].name === 'item-000005', rows.slice(3, 7));
  check('行の挿入: 足した行の同じ列がアクティブ', active?.row === 5 && active?.col === nameCol, active);
  await undo(page);
  rows = await rowsNow(page);
  check('行の挿入: 元に戻す 1 回で消える', rows.length === 40 && rows[5].name === 'item-000006', rows.length);

  // 3 行を選んで上に挿入 → 3 行。
  await leftClick(page, 1, 'name');
  await page.keyboard.down('Shift');
  await leftClick(page, 3, 'name');
  await page.keyboard.up('Shift');
  await rightClick(page, 2, 'name');
  const m3 = await menu(page);
  check('行の挿入: 3 行を選ぶと「上に 3 行を挿入」「3 行を削除」', m3?.labels.includes('上に 3 行を挿入') && m3?.labels.includes('3 行を削除'), m3?.labels);
  await pickItem(page, '上に 3 行を挿入');
  await waitIdle(page, 300);
  rows = await rowsNow(page);
  check('行の挿入: 上に 3 行(1〜3 行目が空・4 行目が item-000002)', rows.length === 43 && rows.slice(1, 4).every((r) => r.name === '') && rows[4].name === 'item-000002', rows.slice(0, 5));
  await undo(page);

  // 行を削除(2 行)。元に戻す 1 回。
  await leftClick(page, 6, 'qty');
  await page.keyboard.down('Shift');
  await leftClick(page, 7, 'qty');
  await page.keyboard.up('Shift');
  await rightClick(page, 6, 'qty');
  await pickItem(page, '2 行を削除');
  await waitIdle(page, 300);
  rows = await rowsNow(page);
  check('行の削除: 2 行を消す(確かめない)', rows.length === 38 && rows[6].name === 'item-000009', rows.slice(5, 8));
  await undo(page);
  rows = await rowsNow(page);
  check('行の削除: 元に戻す 1 回で戻る', rows.length === 40 && rows[6].name === 'item-000007', rows.length);

  // 「値」で絞り込む(set の列)→ その値の行だけ。並び替え。
  const category = await page.evaluate(() => window.__rows()[2].category);
  await rightClick(page, 2, 'category');
  const mc = await menu(page);
  const filterLabel = mc?.labels.find((l) => l.endsWith('で絞り込む'));
  check('絞り込み: 項目の名前はセルの文字(「C」で絞り込む の形)', filterLabel === `「${category}」で絞り込む`, filterLabel);
  await pickItem(page, filterLabel);
  await waitIdle(page, 400);
  const view = await page.evaluate(() => window.__grid.getExportData({ scope: 'view' }).rows.length);
  const expected = await page.evaluate((c) => window.__rows().filter((r) => r.category === c).length, category);
  check('絞り込み: その値の行だけ残る', view === expected && view > 0, { view, expected });
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: {} } }));
  await waitIdle(page, 300);
  await rightClick(page, 0, 'custom');
  const mcu = await menu(page);
  const customFilter = mcu?.entries.find((e) => e.label?.endsWith('で絞り込む'));
  check('絞り込み: フィルターの種類の無い列では押せない形', customFilter?.disabled === true, customFilter);
  await closeMenu(page);
  await rightClick(page, 0, 'price');
  await pickItem(page, '降順で並び替え');
  const sort = await page.evaluate(() => window.__grid.getState().sort);
  check('並び替え: 降順で並び替え = その列の降順', JSON.stringify(sort) === JSON.stringify([{ columnKey: 'price', direction: 'desc' }]), sort);
  await rightClick(page, 0, 'price');
  await pickItem(page, '降順で並び替え');
  const stillSorted = await page.evaluate(() => window.__grid.getState().sort);
  // 変更(1.18.0 の点検 MN1-04 / MN4-06): 同じ向きの並べ替えをもう一度押しても外さない(項目の名前どおり)。
  check(
    '並び替え: 同じ向きをもう一度押しても外さない(その列の降順のまま)',
    JSON.stringify(stillSorted) === JSON.stringify([{ columnKey: 'price', direction: 'desc' }]),
    stillSorted,
  );
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await waitIdle(page, 300);

  // 行番号のメニュー: メモ・絞り込み・並び替えは出さない。
  await rightClickRowHeader(page, 3);
  const mr = await menu(page);
  check(
    '行番号: 「行のメニュー」で、絞り込み・並び替えは出さない',
    mr?.name === '行のメニュー' &&
      JSON.stringify(mr?.labels) === JSON.stringify(['切り取り', 'コピー', '貼り付け', '上に行を挿入', '下に行を挿入', '行を削除', '内容を消す']),
    mr,
  );
  await pickItem(page, 'コピー');
  const rowCopy = await clipboard(page);
  check('行番号: コピーはその行の全部の列', rowCopy !== null && rowCopy.includes('item-000004') && rowCopy.split('\t').length > 5, rowCopy);

  // 読み取り専用: 書き換える項目を出さない。
  await page.evaluate(() => window.__setProps({ readOnly: true }));
  await waitIdle(page, 150);
  await rightClick(page, 1, 'name');
  const mro = await menu(page);
  check('読み取り専用: コピー・絞り込み・並び替えだけ', JSON.stringify(mro?.labels) === JSON.stringify(['コピー', '「item-000002」で絞り込む', '昇順で並び替え', '降順で並び替え']), mro?.labels);
  await closeMenu(page);
  await page.evaluate(() => window.__setProps({ readOnly: false, loading: true }));
  await waitIdle(page, 150);
  await rightClick(page, 1, 'name');
  const ml = await menu(page);
  const disabledWhileLoading = ml?.entries.filter((e) => e.label && e.disabled).map((e) => e.label);
  check(
    '読み込み中: 切り取り・貼り付け・行の挿入と削除・内容を消すは押せない形(コピーは押せる)',
    ['切り取り', '貼り付け', '上に行を挿入', '下に行を挿入', '行を削除', '内容を消す'].every((l) => disabledWhileLoading?.includes(l)) &&
      !disabledWhileLoading?.includes('コピー'),
    disabledWhileLoading,
  );
  await closeMenu(page);
  await page.evaluate(() => window.__setProps({ loading: false }));
  await waitIdle(page, 150);

  // 追加(1.18.0 の点検 MN4-04): メニューを開いている間に読み込みが始まったら閉じる(押せる形のまま押しても何もしなかった)。
  await rightClick(page, 1, 'name');
  const openBeforeLoading = (await menu(page)) !== null;
  await page.evaluate(() => window.__setProps({ loading: true }));
  await waitIdle(page, 200);
  const openAfterLoading = (await menu(page)) !== null;
  check('読み込み中: 開いている間に読み込みが始まったらメニューを閉じる', openBeforeLoading && !openAfterLoading, { openBeforeLoading, openAfterLoading });
  await page.evaluate(() => window.__setProps({ loading: false }));
  await waitIdle(page, 150);

  // 追加(1.18.0 の点検 MN4-03): 書けないセル(canEditCell が false の列)だけが対象なら、切り取り・内容を消すは押せない形。
  await page.evaluate(() => window.__setProps({ canEditCell: (_r, _c, _row, column) => column.key !== 'price' }));
  await waitIdle(page, 150);
  await rightClick(page, 1, 'price');
  const mlock = await menu(page);
  const lockDisabled = mlock?.entries.filter((e) => e.label && e.disabled).map((e) => e.label);
  check(
    '書けないセル: 切り取り・内容を消すは押せない形(コピーは押せる)',
    lockDisabled?.includes('切り取り') && lockDisabled?.includes('内容を消す') && !lockDisabled?.includes('コピー'),
    lockDisabled,
  );
  await closeMenu(page);
  await page.evaluate(() => window.__setProps({ canEditCell: undefined }));
  await waitIdle(page, 150);

  // 追加(1.18.0 の点検 MN3-02 / MN6-07): キーの表示のあるメニューは 260px(長い名前が 1 文字ずつ折り返さない)。
  await rightClick(page, 1, 'name');
  const menuWidth = await page.evaluate(() => document.querySelector('.ssg-menu-panel[role="menu"]')?.getBoundingClientRect().width ?? null);
  const labelLines = await page.evaluate(() => {
    const label = [...document.querySelectorAll('.ssg-menu-panel .ssg-menu-label')].find((el) => (el.textContent ?? '').includes('で絞り込む'));
    if (!label) return null;
    const lineHeight = parseFloat(getComputedStyle(label).lineHeight) || 16;
    return Math.round(label.getBoundingClientRect().height / lineHeight);
  });
  check('メニューの幅: キーの表示があれば 260px・絞り込みの名前は 1 行', menuWidth !== null && Math.abs(menuWidth - 260) <= 1 && labelLines === 1, { menuWidth, labelLines });
  await closeMenu(page);

  // Shift+F10: アクティブセルで開き、先頭の項目にフォーカス。↓ と Enter で押せる。
  await leftClick(page, 5, 'name');
  await focusGrid(page);
  await page.keyboard.press('Shift+F10');
  await waitIdle(page, 250);
  const focusedFirst = await page.evaluate(() => (document.activeElement?.querySelector?.('.ssg-menu-label')?.textContent ?? '').trim());
  check('Shift+F10: 先頭の項目(切り取り)にフォーカス', focusedFirst === '切り取り', focusedFirst);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await waitIdle(page, 250);
  const kbCopy = await clipboard(page);
  check('Shift+F10: ↓ と Enter でコピー(item-000006)', kbCopy === 'item-000006', kbCopy);

  // 自分の項目と混ぜる: defaultItems の後ろに区切りと自分の項目。名前だけで押せる項目が無ければ開かない。
  await page.evaluate(() =>
    window.__setProps({
      getContextMenuItems: (params) => [
        ...(params.defaultItems ?? []),
        'separator',
        { label: '自分の項目', shortcut: 'Ctrl+Shift+Y', onSelect: () => window.__events.push({ type: 'own-item', row: params.target.rowIndex }) },
      ],
    }),
  );
  await waitIdle(page, 150);
  await rightClick(page, 2, 'name');
  const mo = await menu(page);
  const own = mo?.entries.at(-1);
  check(
    '自分の項目: 標準の項目の後ろに区切りと自分の項目(自分のキーの表示も aria-keyshortcuts)',
    own?.label === '自分の項目' && own?.keys === 'Control+Shift+Y' && mo?.entries.at(-2)?.sep === true && mo?.labels[0] === '切り取り',
    mo?.entries.slice(-3),
  );
  await pickItem(page, '自分の項目');
  const ownEvents = await page.evaluate(() => window.__events.filter((e) => e.type === 'own-item'));
  check('自分の項目: 押すと onSelect', ownEvents.length === 1 && ownEvents[0].row === 2, ownEvents);
  await page.evaluate(() => window.__setProps({ readOnly: true, getContextMenuItems: () => ['cut', 'paste'] }));
  await waitIdle(page, 150);
  const defaultPrevented = await page.evaluate(() => {
    const cell = document.querySelector('.ssg-body-row[data-row-index="1"] .ssg-body-cell[data-ssg-col-key="name"]');
    const rect = cell.getBoundingClientRect();
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: rect.left + 5, clientY: rect.top + 5 });
    cell.dispatchEvent(ev);
    return { prevented: ev.defaultPrevented, menu: document.querySelector('.ssg-menu-panel') !== null };
  });
  check('名前だけで押せる項目が 1 つも無ければ開かない(ブラウザのメニューのまま)', defaultPrevented.prevented === false && defaultPrevented.menu === false, defaultPrevented);
  await page.evaluate(() => window.__setProps({ readOnly: false, getContextMenuItems: undefined }));
  await waitIdle(page, 150);

  // Mac: ⌘X / ⌘C / ⌘V と ⇧F2(aria-keyshortcuts は Meta+C)。
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel', configurable: true });
    Object.defineProperty(navigator, 'userAgentData', { get: () => ({ platform: 'macOS' }), configurable: true });
    window.__setProps({ cellNotes: [], onCellNotesChange: () => {} });
  });
  await waitIdle(page, 200);
  await rightClick(page, 1, 'name');
  const mm = await menu(page);
  const mac = (label) => mm?.entries.find((e) => e.label === label);
  check(
    'Mac: キーの表示は ⌘X / ⌘C / ⌘V / ⇧F2(aria-keyshortcuts は Meta+C / Shift+F2)',
    mac('切り取り')?.shortcut === '⌘X' && mac('コピー')?.shortcut === '⌘C' && mac('コピー')?.keys === 'Meta+C' && mac('メモを追加')?.shortcut === '⇧F2' && mac('メモを追加')?.keys === 'Shift+F2',
    mm?.entries,
  );
  await closeMenu(page);
  check('ページのエラーなし(行の挿入と削除ほか)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ── 行のグループ化: 上に / 下に行を挿入は出さず、行を削除は出す ──
{
  const { page, pageErrors, close } = await open('grouping', { query: 'n=40', viewport: { width: 1400, height: 800 } });
  await useStandardMenu(page);
  await page.evaluate(() => window.__grid.expandAllGroups?.());
  await waitIdle(page, 300);
  // データの行(行のキーが数 = ハーネスの id。グループ行のキーは文字)。
  const dataRow = await page.evaluate(() => {
    for (let i = 0; i < 8; i += 1) {
      if (typeof window.__grid.getRowKey(i) === 'number') return i;
    }
    return null;
  });
  if (dataRow === null) {
    check('行のグループ化: データの行が見つかる', false, dataRow);
  } else {
    await rightClick(page, dataRow, 'name');
    const mg = await menu(page);
    check('行のグループ化: 行の挿入は出さず、行の削除は出す', mg !== null && !mg.labels.some((l) => l.includes('挿入')) && mg.labels.includes('行を削除'), mg?.labels);
    await closeMenu(page);
  }
  check('ページのエラーなし(行のグループ化)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ── メモ ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=300', viewport: { width: 1400, height: 800 } });
  await useStandardMenu(page);
  await setupNotes(page, [
    { rowKey: 2, columnKey: 'qty', text: '入荷待ち' },
    { rowKey: 4, columnKey: 'name', text: '見るだけのメモ', readOnly: true },
  ]);
  await waitIdle(page, 200);

  // 印とツールチップ(行のキー 2 = 2 行目 = 表の 1 行目)。
  check('メモ: メモのあるセルに印(.ssg-body-cell--has-note)', (await hasNoteMark(page, 1, 'qty')) === true && (await hasNoteMark(page, 1, 'name')) === false);
  check('メモ: ツールチップの文にメモ', (await tooltipOf(page, 1, 'qty'))?.includes('入荷待ち'), await tooltipOf(page, 1, 'qty'));

  // 右クリック → メモを追加 → 画面(セルの右・フォーカス・読み上げの名前)→ Ctrl+Enter で保存。
  await leftClick(page, 5, 'price');
  await rightClick(page, 5, 'price');
  const mn = await menu(page);
  check('メモ: メモの無いセルは「メモを追加」(Shift+F2)', mn?.entries.find((e) => e.label === 'メモを追加')?.shortcut === 'Shift+F2', mn?.labels);
  await pickItem(page, 'メモを追加');
  await waitIdle(page, 300);
  const cell = await cellBox(page, 5, 'price');
  let ed = await editor(page);
  check(
    'メモの画面: role="dialog" と名前(セルの番地)・入力欄にフォーカス・入力欄の名前と説明(キーの案内)',
    ed?.role === 'dialog' && /メモ/.test(ed?.name ?? '') && ed?.focused === true && ed?.inputName === 'メモの文' && /Ctrl\+Enter/.test(ed?.description ?? ''),
    ed,
  );
  check('メモの画面: セルの右に上をそろえて置く', ed !== null && Math.abs(ed.left - (cell.x + cell.width)) <= 8 && Math.abs(ed.top - cell.y) <= 2, { ed, cell });
  await page.screenshot({ path: `${OUT}menu-notes-${tag}-editor.png` });
  await typeInEditor(page, '単価を確認');
  await page.keyboard.press('Control+Enter');
  await waitIdle(page, 250);
  let changes = await noteChanges(page);
  const focusBack = await page.evaluate(() => document.activeElement?.classList.contains('ssg-shell') ?? false);
  check('メモの画面: Ctrl+Enter で保存(add・行のキー 6・price)', changes.length === 1 && changes[0].type === 'add' && changes[0].rowKey === 6 && changes[0].columnKey === 'price' && changes[0].text === '単価を確認', changes);
  check('メモの画面: 閉じたらグリッドへフォーカスが戻る・印が付く', (await editor(page)) === null && focusBack && (await hasNoteMark(page, 5, 'price')) === true, focusBack);

  // Shift+F2: メモのあるセルで開いて直す(edit)。
  await leftClick(page, 1, 'qty');
  await focusGrid(page);
  await page.keyboard.press('Shift+F2');
  await waitIdle(page, 300);
  ed = await editor(page);
  check('Shift+F2: メモのあるセルで開く(今の文)', ed?.value === '入荷待ち' && ed?.focused === true, ed);
  await typeInEditor(page, '(12/10)');
  await page.keyboard.press('Control+Enter');
  await waitIdle(page, 250);
  changes = await noteChanges(page);
  check('Shift+F2: 直して保存すると edit', changes.at(-1)?.type === 'edit' && changes.at(-1)?.text === '入荷待ち(12/10)', changes.at(-1));

  // 追加(1.18.0 の点検 P2 = MN6-01 / MN2-02): Shift+F2 のすぐ後に打った文字はセルを書き換えず、メモの文へ入る。
  const qtyBeforeQuick = await page.evaluate(() => window.__rows()[1].qty);
  await page.keyboard.press('Shift+F2');
  await page.keyboard.type('xy');
  await waitIdle(page, 300);
  ed = await editor(page);
  const qtyAfterQuick = await page.evaluate(() => window.__rows()[1].qty);
  check(
    'Shift+F2: すぐ後に打った文字はメモの文へ入り、セルは書き換えない',
    ed !== null && ed.value.endsWith('xy') && qtyAfterQuick === qtyBeforeQuick && (await page.evaluate(() => document.querySelector('.ssg-cell-editor') === null)),
    { value: ed?.value, qtyBeforeQuick, qtyAfterQuick },
  );
  await page.keyboard.press('Escape');
  await waitIdle(page, 200);

  // Esc はやめる(書かない)。
  await page.keyboard.press('Shift+F2');
  await waitIdle(page, 300);
  await typeInEditor(page, 'やめる');
  await page.keyboard.press('Escape');
  await waitIdle(page, 200);
  check('Esc: 書かずに閉じる', (await editor(page)) === null && (await noteChanges(page)).length === changes.length);

  // 外を押したら保存して閉じる。
  await page.keyboard.press('Shift+F2');
  await waitIdle(page, 300);
  await typeInEditor(page, '!');
  await page.mouse.click(5, 5);
  await waitIdle(page, 250);
  changes = await noteChanges(page);
  check('外を押す: 書き換えていれば保存して閉じる', (await editor(page)) === null && changes.at(-1)?.text === '入荷待ち(12/10)!', changes.at(-1));

  // ページのスクロールでは閉じず、セルについていく。表の中のスクロールでは保存して閉じる。
  await page.evaluate(() => {
    const spacer = document.createElement('div');
    spacer.id = 'tall-spacer';
    spacer.style.height = '2000px';
    document.body.appendChild(spacer);
  });
  await leftClick(page, 3, 'price');
  await focusGrid(page);
  await page.keyboard.press('Shift+F2');
  await waitIdle(page, 300);
  await typeInEditor(page, 'ページ');
  const beforeScroll = await editor(page);
  await page.evaluate(() => window.scrollBy(0, 60));
  await waitIdle(page, 250);
  const afterScroll = await editor(page);
  check(
    'ページのスクロール: 閉じずにセルについていく(上へ 60px)',
    afterScroll !== null && beforeScroll !== null && Math.abs(beforeScroll.top - afterScroll.top - 60) <= 2 && afterScroll.value === 'ページ',
    { before: beforeScroll?.top, after: afterScroll?.top },
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await waitIdle(page, 150);
  await scrollTo(page, 200);
  await waitIdle(page, 250);
  changes = await noteChanges(page);
  check('表のスクロール: 保存して閉じる', (await editor(page)) === null && changes.at(-1)?.type === 'add' && changes.at(-1)?.text === 'ページ', changes.at(-1));
  await scrollTo(page, 0);
  await page.evaluate(() => document.getElementById('tall-spacer')?.remove());
  await waitIdle(page, 200);

  // 削除(メニュー)。
  await rightClick(page, 3, 'price');
  const md = await menu(page);
  check('メモのあるセル: 「メモを編集」「メモを削除」', md?.labels.includes('メモを編集') && md?.labels.includes('メモを削除'), md?.labels);
  await pickItem(page, 'メモを削除');
  changes = await noteChanges(page);
  check('メモを削除: delete で知らせ、印が消える', changes.at(-1)?.type === 'delete' && (await hasNoteMark(page, 3, 'price')) === false, changes.at(-1));

  // 見るだけのメモ(readOnly)。
  await rightClick(page, 3, 'name');
  const mv = await menu(page);
  check('見るだけのメモ: 「メモを見る」だけ(削除は出さない)', mv?.labels.includes('メモを見る') && !mv?.labels.includes('メモを削除'), mv?.labels);
  await pickItem(page, 'メモを見る');
  await waitIdle(page, 300);
  ed = await editor(page);
  check('見るだけのメモ: 入力欄は読み取り専用・「閉じる」だけ', ed?.readOnly === true && JSON.stringify(ed?.buttons) === JSON.stringify(['閉じる']), ed);
  await page.keyboard.press('Escape');
  await waitIdle(page, 200);

  // 元に戻すに入らない。
  const countBefore = (await noteChanges(page)).length;
  const notesBefore = await page.evaluate(() => window.__notes.length);
  await undo(page);
  const notesAfter = await page.evaluate(() => window.__notes.length);
  check('元に戻す: メモの変更は戻さない', notesBefore === notesAfter && (await noteChanges(page)).length === countBefore, { notesBefore, notesAfter });

  // 追加(1.18.0 の点検 P3 = MN4-02 / MN5-06): 開いている間に並べ替えでその行が動いたら、書き換えた文を保存して閉じる。
  await leftClick(page, 2, 'price');
  await focusGrid(page);
  await page.keyboard.press('Shift+F2');
  await waitIdle(page, 300);
  await typeInEditor(page, '動く行');
  const changesBeforeMove = (await noteChanges(page)).length;
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'id', direction: 'desc' }] }));
  await waitIdle(page, 300);
  const movedChanges = await noteChanges(page);
  check(
    '行が動いたら: メモの画面を保存して閉じる(行のキー 3 の price)',
    (await editor(page)) === null && movedChanges.length === changesBeforeMove + 1 && movedChanges.at(-1)?.rowKey === 3 && movedChanges.at(-1)?.text === '動く行',
    movedChanges.at(-1),
  );
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await waitIdle(page, 300);

  // 並べ替えに付いていく(行のキーで持つ)。
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'id', direction: 'desc' }] }));
  await waitIdle(page, 300);
  const sortedIndex = await page.evaluate(() => window.__grid.getViewRowIndex(2));
  await page.evaluate((i) => window.__grid.scrollToRow(i), sortedIndex);
  await waitIdle(page, 300);
  check('並べ替え: メモは行に付いていく(行のキー 2 の数量)', (await hasNoteMark(page, sortedIndex, 'qty')) === true, sortedIndex);
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await waitIdle(page, 300);

  // openCellNote: 遠くの行(250 行目)を見える所へ動かして開く。
  const qtyCol = await colIndex(page, 'qty');
  const opened = await page.evaluate((col) => window.__grid.openCellNote(250, col), qtyCol);
  await waitIdle(page, 400);
  ed = await editor(page);
  const farCell = await cellBox(page, 250, 'qty').catch(() => null);
  check('openCellNote: 遠くの行を見える所へ動かし、セルの横に開く(true)', opened === true && ed !== null && farCell !== null && Math.abs(ed.top - farCell.y) <= 2, { opened, ed, farCell });
  // 追加(1.18.0 の点検 MN5-05 / MN4-08): アクティブセルもそのセルへ移る(閉じた後のキーがそこで効く)。
  const farActive = await activeCell(page);
  check('openCellNote: アクティブセルも渡したセルへ移る', farActive?.row === 250 && farActive?.col === qtyCol, farActive);
  await page.keyboard.press('Escape');
  await waitIdle(page, 200);
  await scrollTo(page, 0);

  // getExportData の notes(列のメモと書いたメモ)。
  const exported = await page.evaluate(() => window.__grid.getExportData({ includeNotes: true }).notes);
  check(
    'getExportData: notes に書いたメモ(行と列の位置・文)',
    Array.isArray(exported) && exported.some((n) => n.text === '入荷待ち(12/10)!') && exported.some((n) => n.text === '見るだけのメモ'),
    exported,
  );

  // 右の端のセル: 画面が右に収まらなければセルの左へ。
  await page.evaluate(() => window.__setProps({ cellNotes: [...window.__notes, { rowKey: 1, columnKey: 'status', text: '右の端' }] }));
  await waitIdle(page, 200);
  const statusCol = await colIndex(page, 'status');
  await page.evaluate((col) => window.__grid.openCellNote(0, col), statusCol);
  await waitIdle(page, 400);
  ed = await editor(page);
  const statusBox = await cellBox(page, 0, 'status');
  check('置き場所: 右に収まらないセルでは左に置く', ed !== null && ed.right <= statusBox.x + 2, { ed, statusBox });
  await page.keyboard.press('Escape');
  await waitIdle(page, 200);

  // 見るだけの表(onCellNotesChange なし): メモの無いセルの Shift+F2 は今までどおり編集を始める。
  await setupNotes(page, [{ rowKey: 2, columnKey: 'qty', text: '入荷待ち' }], { writable: false });
  await waitIdle(page, 200);
  await rightClick(page, 2, 'name');
  const mvo = await menu(page);
  const viewItem = mvo?.entries.find((e) => e.label === 'メモを見る');
  check('見るだけの表: メモの無いセルの「メモを見る」は押せない形', viewItem?.disabled === true, mvo?.entries);
  await closeMenu(page);
  await leftClick(page, 2, 'name');
  await focusGrid(page);
  await page.keyboard.press('Shift+F2');
  await waitIdle(page, 250);
  const editing = await page.evaluate(() => window.__grid.getState?.() && document.querySelector('.ssg-body-cell input, .ssg-cell-editor input, .ssg-editor input') !== null);
  check('見るだけの表: メモの無いセルの Shift+F2 は編集を始める(F2 と同じ)', editing === true && (await editor(page)) === null, editing);
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);

  check('ページのエラーなし(メモ)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

summary();