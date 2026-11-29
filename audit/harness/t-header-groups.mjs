// 追加(1.6.0 / 列見出しの多段化): 列のグループ(columnGroups)の実ブラウザでの確かめ(`?s=groups`。定義は shared.ts の
//   HARNESS_COLUMN_GROUPS = 商品(ID は左に固定、名前は中央 = 固定の境目で分かれる)/ 売上(閉じると単価だけ残す)> 金額 /
//   情報(閉じると先頭の 1 列、中央寄せ)/ 状態の列(右に固定、右寄せ)。グループに入らない列はスコア・カスタム)。
//   - 段の位置: グループの見出しは中の列の見出しの左右の端にそろい、列見出しの行はグループの段のすぐ下、グループに入らない列と
//     浅いグループの列の見出しは上の段まで伸びる。固定の境目で分かれたグループはペインごとに名前を出す。読み上げの行番号。
//   - 縦にスクロールしても段と列見出しは上に残り、横にスクロールすると中央のグループの名前が左の固定ペインの右に留まる。
//   - 見出しを押すと中の列を選び(Shift で広げる。押したまま動かしてもグループの列は選んだまま)、開閉のボタンで閉じる / 開く(通知)、右端を引くと中の列の幅を比のまま変える。
//   - 列見出しのドラッグはグループの中だけ、グループの掴み手でグループごと動く。ツールパネルの「列」タブ。エクスポートの段。
//   Solid 版は SSG_AUDIT_FRAMEWORK=solid HARNESS_BASE=http://127.0.0.1:5179/。スクリーンショットは .out/header-groups-<版>-<ブラウザ>.png。
import { open, check, summary, waitIdle, unexpectedPageErrors, header, cell, events, clearEvents, scrollTo, BROWSER, FRAMEWORK, OUT } from './pw.mjs';

const { page, close, pageErrors } = await open('groups', { viewport: { width: 1300, height: 640 } });
await waitIdle(page, 400);

const rectOf = (selector) =>
  page.evaluate((s) => {
    const element = document.querySelector(s);
    if (!element) return null;
    const r = element.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
  }, selector);
const groupRects = (key) =>
  page.evaluate((k) =>
    [...document.querySelectorAll(`[data-ssg-col-group="${k}"]`)].map((element) => {
      const r = element.getBoundingClientRect();
      const label = element.querySelector('.ssg-col-group-label')?.getBoundingClientRect();
      return {
        pane: element.closest('.ssg-col-group-block')?.getAttribute('data-pane'),
        x: r.x,
        right: r.right,
        y: r.y,
        h: r.height,
        text: element.querySelector('.ssg-col-group-title')?.textContent ?? '',
        labelX: label?.x ?? null,
        labelRight: label?.right ?? null,
        colindex: element.getAttribute('aria-colindex'),
        colspan: element.getAttribute('aria-colspan'),
        rowindex: element.closest('[role="row"]')?.getAttribute('aria-rowindex'),
      };
    }),
  key);
const headerRect = (key) => rectOf(`.ssg-header-row .ssg-header-cell[data-ssg-col-key="${key}"]`);
const near = (a, b, tolerance = 1.5) => a !== null && b !== null && Math.abs(a - b) <= tolerance;
const columnKeys = () => page.evaluate(() => window.__columns().map((column) => column.key));
const hiddenKeys = () => page.evaluate(() => window.__columns().filter((column) => column.visible === false).map((column) => column.key));

// ── 段の位置と読み上げ ──
{
  const sales = (await groupRects('sales'))[0];
  const amount = (await groupRects('amount'))[0];
  const qty = await headerRect('qty');
  const price = await headerRect('price');
  const category = await headerRect('category');
  const score = await headerRect('score');
  const block = await rectOf('.ssg-col-group-block[data-pane="center"]');
  check(
    '段の位置: グループの見出しは中の列の見出しの左右の端にそろう(売上 = 数量〜カテゴリ、金額 = 数量〜単価)',
    sales && amount && qty && price && category &&
      near(sales.x, qty.x) && near(sales.right, category.right) && near(amount.x, qty.x) && near(amount.right, price.right),
    { sales, amount, qty, price, category },
  );
  check(
    '段の位置: 列見出しの行はグループの段のすぐ下、浅い列(カテゴリ)は 1 段・グループに入らない列(スコア)は 2 段ぶん上へ伸びる',
    block && qty && category && score && near(qty.y, block.bottom) && near(category.y, amount.y) && near(score.y, block.y) &&
      near(score.bottom, qty.bottom) && near(category.bottom, qty.bottom),
    { block, qty, category, score, amount },
  );
  const item = await groupRects('item');
  check(
    '固定の境目で分かれたグループ(商品)は左と中央のペインに分け、名前をそれぞれに出す',
    item.length === 2 && item[0]?.pane === 'left' && item[1]?.pane === 'center' && item.every((cell) => cell.text === '商品'),
    item,
  );
  const aria = await page.evaluate(() => ({
    rowcount: document.querySelector('[role="grid"]')?.getAttribute('aria-rowcount'),
    rows: window.__rows().length,
    headerRow: document.querySelector('.ssg-header-row')?.getAttribute('aria-rowindex'),
    firstBody: document.querySelector('.ssg-body-row[data-row-index="0"]')?.getAttribute('aria-rowindex'),
  }));
  check(
    '読み上げ: 段 2 つ + 列見出し 1 行 + 行(aria-rowcount)、列見出しの行は 3 行目、最初の行は 4 行目、売上は colspan 3',
    Number(aria.rowcount) === aria.rows + 3 && aria.headerRow === '3' && aria.firstBody === '4' && sales?.colspan === '3' && sales?.rowindex === '1' && amount?.rowindex === '2',
    { aria, sales, amount },
  );
  const info = (await groupRects('info'))[0];
  const st = (await groupRects('st'))[0];
  check(
    'headerAlign: 情報は名前が中央、状態の列は右に寄る',
    info && st && Math.abs((info.labelX + info.labelRight) / 2 - (info.x + info.right) / 2) < 14 && st.right - st.labelRight < 14,
    { info, st },
  );
  await page.screenshot({ path: `${OUT}header-groups-${FRAMEWORK}-${BROWSER}.png` });
}

// ── スクロール ──
{
  const before = await headerRect('qty');
  const beforeGroup = (await groupRects('amount'))[0];
  await scrollTo(page, 3000);
  await waitIdle(page, 300);
  const after = await headerRect('qty');
  const afterGroup = (await groupRects('amount'))[0];
  check(
    '縦にスクロールしても段と列見出しは上に残る',
    before && after && near(before.y, after.y) && beforeGroup && afterGroup && near(beforeGroup.y, afterGroup.y),
    { before, after, beforeGroup, afterGroup },
  );
  // 横にスクロールして確かめる間だけ狭くする(表が窓より広くなるように)。
  await page.setViewportSize({ width: 900, height: 640 });
  await waitIdle(page, 300);
  await scrollTo(page, 0, 0);
  await waitIdle(page, 200);
  const pinnedEdge = await page.evaluate(() => {
    const left = document.querySelector('.ssg-header-row[data-pane="left"]')?.getBoundingClientRect();
    return left ? left.right : 0;
  });
  // 金額(左寄せ)の始まりが左の固定ペインの下へ隠れるまで流すと、名前は固定ペインの右に留まる。
  const amount0 = (await groupRects('amount'))[0];
  await scrollTo(page, 0, Math.max(0, Math.round(amount0.x - pinnedEdge + 60)));
  await waitIdle(page, 300);
  const amount1 = (await groupRects('amount'))[0];
  check(
    '横にスクロールすると、左寄せのグループ(金額)の名前は左の固定ペインの右に留まる',
    amount1 && amount1.x < pinnedEdge && amount1.labelX >= pinnedEdge - 1 && amount1.labelX <= pinnedEdge + 12,
    { pinnedEdge, amount1 },
  );
  // さらに流してグループの終わりが近づくと、名前はグループの右端に押されて一緒に隠れていく(グループの外へは出ない)。
  const sales0 = (await groupRects('sales'))[0];
  await scrollTo(page, 0, Math.max(0, Math.round(sales0.right - pinnedEdge - 30 + (await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollLeft)))));
  await waitIdle(page, 300);
  const sales1 = (await groupRects('sales'))[0];
  check(
    '横にスクロールしてグループの終わりが近づくと、名前はグループの右端に沿って隠れていく',
    sales1 && sales1.labelX < pinnedEdge && sales1.labelRight <= sales1.right + 0.5 && sales1.right - sales1.labelRight < 10,
    { pinnedEdge, sales1 },
  );
  // 中央寄せ(情報)は留めない(セルの中央)。
  const info1 = (await groupRects('info'))[0];
  check(
    '中央寄せのグループ(情報)は横に流しても名前をセルの中央に置く',
    info1 && Math.abs((info1.labelX + info1.labelRight) / 2 - (info1.x + info1.right) / 2) < 14,
    info1,
  );
  await scrollTo(page, 0, 0);
  await page.setViewportSize({ width: 1300, height: 640 });
  await waitIdle(page, 300);
}

// ── 選択 ──
{
  const colOf = (key) => page.evaluate((k) => window.__grid.getColIndex(k), key);
  const amountCell = page.locator('[data-ssg-col-group="amount"] .ssg-col-group-title').first();
  await amountCell.click();
  await waitIdle(page, 150);
  const selection = await page.evaluate(() => window.__grid.getSelection());
  const [qtyCol, priceCol, categoryCol] = [await colOf('qty'), await colOf('price'), await colOf('category')];
  check('見出しを押すと中の列を選ぶ(金額 = 数量と単価)', selection?.type === 'col' && selection.startCol === qtyCol && selection.endCol === priceCol, { selection, qtyCol, priceCol });
  const selectedLook = await page.evaluate(() => document.querySelector('[data-ssg-col-group="amount"]')?.classList.contains('ssg-header-cell--selected'));
  check('選んだグループの見出しは選択の見た目', selectedLook === true, selectedLook);
  await page.keyboard.down('Shift');
  await page.locator('[data-ssg-col-group="sales"] .ssg-col-group-title').first().click();
  await page.keyboard.up('Shift');
  await waitIdle(page, 150);
  const extended = await page.evaluate(() => window.__grid.getSelection());
  check('Shift で今の列の選択から広げる(数量〜カテゴリ)', extended?.type === 'col' && Math.min(extended.startCol, extended.endCol) === qtyCol && Math.max(extended.startCol, extended.endCol) === categoryCol, { extended, categoryCol });
  await page.keyboard.press('Escape');

  // 追加(1.6.0 のレビュー QH-1): 押したまま動かしても、グループの列は選んだまま(外へ出ればグループを含めて広げる)。
  const centerOf = async (locator) => {
    const box = await locator.boundingBox();
    return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
  };
  const amountPoint = await centerOf(amountCell);
  const qtyPoint = await centerOf(page.locator('.ssg-header-row [data-ssg-col-key="qty"]').first());
  const categoryPoint = await centerOf(page.locator('.ssg-header-row [data-ssg-col-key="category"]').first());
  if (amountPoint && qtyPoint && categoryPoint) {
    await page.mouse.move(amountPoint.x, amountPoint.y);
    await page.mouse.down();
    await page.mouse.move(qtyPoint.x, qtyPoint.y, { steps: 4 });
    await waitIdle(page, 80);
    const inside = await page.evaluate(() => window.__grid.getSelection());
    await page.mouse.move(categoryPoint.x, categoryPoint.y, { steps: 6 });
    await waitIdle(page, 80);
    const outside = await page.evaluate(() => window.__grid.getSelection());
    await page.mouse.up();
    const span = (sel) => (sel?.type === 'col' ? [Math.min(sel.startCol, sel.endCol), Math.max(sel.startCol, sel.endCol)] : null);
    const groupSpan = [Math.min(qtyCol, priceCol), Math.max(qtyCol, priceCol)];
    check('グループの見出しを押したまま中の列の見出しへ動かしても、グループの列を選んだまま', JSON.stringify(span(inside)) === JSON.stringify(groupSpan), { inside, groupSpan });
    check('外の列へ動かすとグループを含めて広げる', JSON.stringify(span(outside)) === JSON.stringify([groupSpan[0], categoryCol]), { outside, categoryCol });
  } else {
    check('グループの見出しを押したまま中の列の見出しへ動かしても、グループの列を選んだまま', false, 'boundingBox なし');
    check('外の列へ動かすとグループを含めて広げる', false, 'boundingBox なし');
  }
  await page.keyboard.press('Escape');
}

// ── 開閉 ──
{
  await clearEvents(page);
  await page.locator('[data-ssg-col-group="sales"] .ssg-col-group-toggle').first().click();
  await waitIdle(page, 300);
  const shown = await page.evaluate(() => [...document.querySelectorAll('.ssg-header-row .ssg-header-cell[data-ssg-col-key]')].map((element) => element.getAttribute('data-ssg-col-key')));
  const notice = await events(page, 'onColumnGroupOpenChange');
  const sales = (await groupRects('sales'))[0];
  const price = await headerRect('price');
  check(
    '閉じると keep の単価だけ残り、グループの見出しは単価の幅、通知が 1 回',
    !shown.includes('qty') && !shown.includes('category') && shown.includes('price') && sales && price && near(sales.x, price.x) && near(sales.right, price.right) &&
      notice.length === 1 && notice[0]?.payload?.open === false,
    { shown, notice, sales, price },
  );
  const state = await page.evaluate(() => window.__grid.getState().closedColumnGroups);
  check('getState の closedColumnGroups', JSON.stringify(state) === '["sales"]', state);
  await page.locator('[data-ssg-col-group="sales"] .ssg-col-group-toggle').first().click();
  await waitIdle(page, 300);
  const reopened = await page.evaluate(() => document.querySelector('.ssg-header-row [data-ssg-col-key="qty"]') !== null);
  check('開くと戻る', reopened, reopened);
  // keep の無いグループ(情報)は先頭の 1 列を残す。
  await page.evaluate(() => window.__grid.setColumnGroupOpen('info', false));
  await waitIdle(page, 300);
  const infoShown = await page.evaluate(() => ['date', 'active', 'note'].filter((key) => document.querySelector(`.ssg-header-row [data-ssg-col-key="${key}"]`)));
  check('keep の無いグループは先頭の 1 列を残す(setColumnGroupOpen)', JSON.stringify(infoShown) === '["date"]', infoShown);
  await page.evaluate(() => window.__grid.setColumnGroupOpen('info', true));
  await waitIdle(page, 300);
}

// ── 開閉の後の選択とアクティブセル・Shift の起点・列メニューの開閉の項目(1.6.0 の実アプリの点検 G1-01 / G1-02 / G5-02) ──
{
  const colOf = (key) => page.evaluate((k) => window.__grid.getColIndex(k), key);
  // 見た目のアクティブセル(シェルの aria-activedescendant が指すセル)の列。
  const activeColumnKey = () =>
    page.evaluate(() => {
      const id = document.querySelector('[aria-activedescendant]')?.getAttribute('aria-activedescendant');
      return (id ? document.getElementById(id) : null)?.getAttribute('data-ssg-col-key') ?? null;
    });
  // 開閉した後もアクティブセルは同じ列(閉じたグループの右の列は index が変わる)。
  await cell(page, 2, 'note').click();
  await waitIdle(page, 150);
  const noteBefore = await colOf('note');
  await page.locator('[data-ssg-col-group="sales"] .ssg-col-group-toggle').first().click();
  await waitIdle(page, 300);
  const afterClose = { active: await page.evaluate(() => window.__grid.getActiveCell()), note: await colOf('note'), dom: await activeColumnKey() };
  check(
    '閉じた後もアクティブセルは同じ列(メモ)に付いていく',
    afterClose.active?.col === afterClose.note && afterClose.note !== noteBefore && afterClose.dom === 'note',
    { noteBefore, afterClose },
  );
  await page.locator('[data-ssg-col-group="sales"] .ssg-col-group-toggle').first().click();
  await waitIdle(page, 300);
  const afterOpen = { active: await page.evaluate(() => window.__grid.getActiveCell()), note: await colOf('note') };
  check('開き直してもメモの列のまま', afterOpen.active?.col === afterOpen.note && afterOpen.note === noteBefore, afterOpen);
  // 隠れる列(数量)にいたら、残る列(単価)へ移る。
  await cell(page, 2, 'qty').click();
  await waitIdle(page, 150);
  await page.locator('[data-ssg-col-group="sales"] .ssg-col-group-toggle').first().click();
  await waitIdle(page, 300);
  const hiddenActive = { active: await page.evaluate(() => window.__grid.getActiveCell()), price: await colOf('price') };
  check('隠れる列にいたアクティブセルは同じグループの残る列(単価)へ', hiddenActive.active?.col === hiddenActive.price, hiddenActive);
  await page.locator('[data-ssg-col-group="sales"] .ssg-col-group-toggle').first().click();
  await waitIdle(page, 300);

  // Shift で左へ広げても、起点のグループ(情報)を丸ごと残す。
  await page.locator('[data-ssg-col-group="info"] .ssg-col-group-title').first().click();
  await waitIdle(page, 150);
  await page.keyboard.down('Shift');
  await page.locator('[data-ssg-col-group="amount"] .ssg-col-group-title').first().click();
  await page.keyboard.up('Shift');
  await waitIdle(page, 150);
  const leftward = await page.evaluate(() => window.__grid.getSelection());
  const [qtyCol, noteCol] = [await colOf('qty'), await colOf('note')];
  check(
    'Shift で左のグループへ広げても起点のグループ(情報)を丸ごと残す(数量〜メモ)',
    leftward?.type === 'col' && Math.min(leftward.startCol, leftward.endCol) === qtyCol && Math.max(leftward.startCol, leftward.endCol) === noteCol,
    { leftward, qtyCol, noteCol },
  );
  // セルを選んだ状態から Shift でグループの見出しを押すと、その列から列の選択で広げる。
  await cell(page, 3, 'date').click();
  await waitIdle(page, 150);
  await page.keyboard.down('Shift');
  await page.locator('[data-ssg-col-group="amount"] .ssg-col-group-title').first().click();
  await page.keyboard.up('Shift');
  await waitIdle(page, 150);
  const fromCell = await page.evaluate(() => window.__grid.getSelection());
  const dateCol = await colOf('date');
  check(
    'セルの選択から Shift でグループの見出しを押すと、その列から列の選択で広げる(数量〜日付)',
    fromCell?.type === 'col' && Math.min(fromCell.startCol, fromCell.endCol) === qtyCol && Math.max(fromCell.startCol, fromCell.endCol) === dateCol,
    { fromCell, qtyCol, dateCol },
  );
  await page.keyboard.press('Escape');

  // 列メニュー(Alt+↓)の一番上にグループの開閉の項目。
  await cell(page, 2, 'qty').click();
  await waitIdle(page, 150);
  await page.keyboard.press('Alt+ArrowDown');
  await waitIdle(page, 300);
  const menuItems = await page.evaluate(() => [...document.querySelectorAll('.ssg-column-menu [role="menuitem"], [role="menu"] [role="menuitem"]')].map((element) => element.textContent?.trim() ?? ''));
  check('列メニューの一番上に「売上 を閉じる」', menuItems[0]?.includes('売上 を閉じる') === true, menuItems.slice(0, 4));
  const closeItem = page.locator('[role="menu"] [role="menuitem"]', { hasText: '売上 を閉じる' }).first();
  if ((await closeItem.count()) > 0) {
    await closeItem.click();
    await waitIdle(page, 300);
  }
  const closedByMenu = await page.evaluate(() => window.__grid.getState().closedColumnGroups);
  const menuOpen = await page.evaluate(() => document.querySelector('[role="menu"]') !== null);
  check('項目を押すとグループを閉じ、メニューも閉じる', JSON.stringify(closedByMenu) === '["sales"]' && !menuOpen, { closedByMenu, menuOpen });
  await page.evaluate(() => window.__grid.setColumnGroupOpen('sales', true));
  await waitIdle(page, 300);
  await page.keyboard.press('Escape');
}

// ── 幅 ──
{
  const handle = page.locator('[data-ssg-col-group="amount"] .ssg-header-resize').first();
  const box = await handle.boundingBox();
  const before = { qty: (await headerRect('qty')).w, price: (await headerRect('price')).w };
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 50, box.y + box.height / 2, { steps: 4 });
  await page.mouse.move(box.x + box.width / 2 + 100, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await waitIdle(page, 300);
  const after = { qty: (await headerRect('qty')).w, price: (await headerRect('price')).w };
  const ratioBefore = before.qty / (before.qty + before.price);
  const ratioAfter = after.qty / (after.qty + after.price);
  check(
    'グループの右端を引くと中の列の幅を比のまま変える(合計 +100px)',
    near(after.qty + after.price, before.qty + before.price + 100, 2) && Math.abs(ratioBefore - ratioAfter) < 0.02,
    { before, after },
  );
}

// ── ドラッグ ──
{
  // geckodriver の Firefox は (hover: none) = タッチの並びで、細い見出しには grip を出さないので広げる(t-pinned と同じ)。
  if (await page.evaluate(() => matchMedia('(hover: none)').matches)) {
    await page.evaluate(() => window.__setColumns(window.__columns().map((c) => (c.key === 'qty' ? { ...c, width: 130 } : c))));
    await waitIdle(page, 200);
  }
  const dragTo = async (source, target) => {
    const box = await source.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2, { steps: 5 });
    await page.mouse.move(target.x, target.y, { steps: 12 });
    await waitIdle(page, 150);
    await page.mouse.up();
    await waitIdle(page, 500);
  };
  // 数量(金額の中)をカテゴリの後ろへ引く → 金額の外へは出ず、金額の最後(単価の後)に寄る。
  await header(page, 'qty').hover();
  await waitIdle(page, 100);
  const category = await headerRect('category');
  await dragTo(header(page, 'qty').locator('.ssg-header-grip'), { x: category.right - 4, y: category.y + category.h - 10 });
  const order1 = await columnKeys();
  check(
    '列見出しのドラッグはグループの中だけ(数量をカテゴリの後ろへ引くと金額の最後へ)',
    order1.indexOf('qty') === order1.indexOf('price') + 1 && order1.indexOf('category') > order1.indexOf('qty'),
    order1,
  );
  // 売上の掴み手で、売上ごと情報の後ろへ。
  await page.locator('[data-ssg-col-group="sales"]').first().hover();
  await waitIdle(page, 100);
  const note = await headerRect('note');
  const groupGrip = page.locator('[data-ssg-col-group="sales"] .ssg-col-group-grip').first();
  const gripShown = await groupGrip.count();
  if (gripShown > 0) {
    await dragTo(groupGrip, { x: note.right - 4, y: note.y + 10 });
  }
  const order2 = await columnKeys();
  check(
    'グループの掴み手でグループごと動く(売上 = 単価・数量・カテゴリが情報の後ろへ、並びはそのまま)',
    gripShown > 0 && order2.indexOf('note') < order2.indexOf('price') && order2.indexOf('price') + 1 === order2.indexOf('qty') && order2.indexOf('qty') + 1 === order2.indexOf('category'),
    { gripShown, order2 },
  );
  const salesAfter = (await groupRects('sales'))[0];
  const noteAfter = await headerRect('note');
  check('動いた後も売上の見出しは中の列にそろう', salesAfter && noteAfter && near(salesAfter.x, noteAfter.right), { salesAfter, noteAfter });
}

// ── ツールパネルの「列」タブ ──
{
  await page.evaluate(() => window.__grid.openFilterManager());
  await waitIdle(page, 400);
  const tab = page.locator('.ssg-toolpanel [role="tab"]', { hasText: '列' }).first();
  await tab.click();
  await waitIdle(page, 300);
  const groups = await page.evaluate(() => [...document.querySelectorAll('.ssg-toolpanel [role="group"]')].map((element) => element.getAttribute('aria-label')));
  check('ツールパネルの「列」タブはグループごとにまとめる(入れ子も)', ['商品', '売上', '金額', '情報', '状態の列'].every((title) => groups.includes(title)), groups);
  await page.locator('.ssg-toolpanel [data-chooser-group="info"] > .ssg-chooser-group-heading button').click();
  await waitIdle(page, 300);
  const hidden = await hiddenKeys();
  check('グループのチェックで中の列をまとめて隠す', ['date', 'active', 'note'].every((key) => hidden.includes(key)), hidden);
  await page.locator('.ssg-toolpanel [data-chooser-group="info"] > .ssg-chooser-group-heading button').click();
  await waitIdle(page, 300);
  const hiddenAgain = await hiddenKeys();
  check('もう一度押すと戻す', !['date', 'active', 'note'].some((key) => hiddenAgain.includes(key)), hiddenAgain);
  await page.keyboard.press('Escape');
  await waitIdle(page, 300);
}

// ── エクスポート ──
{
  const csv = await page.evaluate(() => window.__grid.exportCsv({ includeColumnGroups: true }).split('\r\n').slice(0, 3));
  const plain = await page.evaluate(() => window.__grid.exportCsv().split('\r\n')[0]);
  check('エクスポートの includeColumnGroups で段が 2 行入り、既定は入らない', csv[0]?.includes('商品') && csv[1]?.includes('金額') && !plain.includes('商品'), { csv, plain });
}

check('ページのエラーなし', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors));
await close();
summary();