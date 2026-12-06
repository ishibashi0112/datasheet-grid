// 追加(1.15.0): ページ送り(pagination)と読み込み中の表示(loading)の実ブラウザでの確かめ。
//   ?s=basic(230 行)に __setProps で pagination / loading を渡す。ページ送り: 下部バーの右の部品(行の範囲・番号・表示件数・
//   今のページの aria-current・読み上げ)/ 1 ページの行だけを描き、行番号と aria-rowindex は通し番号 / ボタン・番号・表示件数・
//   ハンドルでページを替える(onPageChange・スクロールを先頭へ・アクティブセルは新しいページの先頭の行)/ キーと全選択と
//   コピーはページの中だけ / ほかのページのセルを選ぶ・検索・元に戻すはそのページへ替える / 絞り込みで 1 ページ目 /
//   途中のページの下端から貼っても行を足さない・最後のページでは足す / 状態(getState・onStateChange)/ ページ送りの
//   幅はページで変えず、狭い表では「‹ 3 / 5 ›」に段階的に縮む(バー・帯)/ 下部バーを出さない表の帯 / 入力行は最後のページだけ / autoPageSize / serverSide の
//   通し番号(読み込み中の行も)。読み込み中: 行が無い間の骨組み(読み上げない)・「読み込み中」・空の表の文を出さない /
//   行があるときの面と線・編集と元に戻すを止める(選択とコピーはできる)/ 外すと元に戻すが効く。
//   React 版と Solid 版(SSG_AUDIT_FRAMEWORK=solid)の両方で回す。スクリーンショットは .out/pagination-*.png。
import {
  open,
  check,
  summary,
  OUT,
  FRAMEWORK,
  BROWSER,
  unexpectedPageErrors,
  waitIdle,
  focusGrid,
  pasteText,
} from './pw.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const tag = `${FRAMEWORK}-${BROWSER}`;

// Ctrl+C でコピーした文字(Firefox / WebKit は pw.mjs / wd.mjs のクリップボードの代役が受ける)。
const copyByKey = async (page) => {
  await page.evaluate(() => {
    window.__wdClipboard = undefined;
  });
  await page.keyboard.press('Control+c');
  await waitIdle(page, 200);
  return page.evaluate(() => navigator.clipboard.readText());
};

const pageInfo = (page) => page.evaluate(() => window.__grid.getPageInfo());
const activeCell = (page) => page.evaluate(() => window.__grid.getActiveCell());
const waitUntil = async (page, fn, arg, timeout = 4000) => {
  await page.waitForFunction(fn, arg, { timeout }).catch(() => {});
};

// ページ送りの部品と本体の様子。
const readPager = (page) =>
  page.evaluate(() => {
    const nav = document.querySelector('nav.ssg-pager');
    const bar = document.querySelector('.ssg-bar--bottom');
    const visible = (el) => el !== null && el.getBoundingClientRect().width > 0 && getComputedStyle(el).display !== 'none';
    const pages = Array.from(document.querySelectorAll('.ssg-pager-button--page'));
    const firstRow = Array.from(document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-index]')).sort(
      (a, b) => Number(a.getAttribute('data-row-index')) - Number(b.getAttribute('data-row-index')),
    )[0];
    const firstIndex = firstRow?.getAttribute('data-row-index') ?? null;
    const header = firstIndex === null ? null : document.querySelector(`.ssg-body-row[data-row-index="${firstIndex}"] .ssg-row-header-cell`);
    const select = document.querySelector('.ssg-pager-size-select');
    const scroller = document.querySelector('.ssg-scroll-container');
    return {
      nav: nav !== null,
      variant: nav?.classList.contains('ssg-pager--band') ? 'band' : nav?.classList.contains('ssg-pager--bar') ? 'bar' : null,
      inBottomBar: nav !== null && bar !== null && bar.contains(nav),
      paged: bar?.classList.contains('ssg-bar--paged') ?? false,
      rightGap: nav && bar ? Math.round(bar.getBoundingClientRect().right - nav.getBoundingClientRect().right) : null,
      range: document.querySelector('.ssg-pager-range')?.textContent ?? null,
      rangeVisible: visible(document.querySelector('.ssg-pager-range')),
      pages: pages.map((el) => el.textContent),
      pagesVisible: pages.some(visible),
      current: document.querySelector('.ssg-pager-button[aria-current="page"]')?.textContent ?? null,
      status: document.querySelector('.ssg-pager-status')?.textContent ?? null,
      statusVisible: visible(document.querySelector('.ssg-pager-status')),
      prevDisabled: document.querySelector('.ssg-pager-button--prev')?.disabled ?? null,
      nextDisabled: document.querySelector('.ssg-pager-button--next')?.disabled ?? null,
      prevVisible: visible(document.querySelector('.ssg-pager-button--prev')),
      sizeVisible: visible(document.querySelector('.ssg-pager-size')),
      select: select ? select.value : null,
      live: nav?.querySelector('[aria-live]')?.textContent ?? null,
      firstRowIndex: firstIndex,
      firstRowNumber: header?.textContent?.trim() ?? null,
      firstAriaRowIndex: firstRow?.getAttribute('aria-rowindex') ?? null,
      scrollTop: scroller?.scrollTop ?? null,
      band: document.querySelector('.ssg-pager-band') !== null,
    };
  });

const clickPager = async (page, selector) => {
  await page.locator(selector).first().click();
  await waitIdle(page, 160);
};

const rowHeaderText = (page, viewIndex) =>
  page.evaluate(
    (index) => document.querySelector(`.ssg-body-row[data-row-index="${index}"] .ssg-row-header-cell`)?.textContent?.trim() ?? null,
    viewIndex,
  );

// ── ページ送り(230 行・1 ページ 50 行)──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=230', viewport: { width: 1400, height: 800 } });
  await page.evaluate(() => {
    window.__pages = [];
    window.__setProps({ pagination: { pageSize: 50 }, onPageChange: (info) => window.__pages.push(info), enableRowSelection: false });
  });
  await waitIdle(page, 250);
  const first = await readPager(page);
  check('部品: 既定の下部バーの右にページ送り(nav)', first.nav && first.variant === 'bar' && first.inBottomBar && first.paged && first.rightGap !== null && first.rightGap < 24, JSON.stringify(first));
  check(
    '部品: 行の範囲・番号のボタン・表示件数・今のページの aria-current・前は押せない',
    first.range === '1–50 / 230 行' &&
      JSON.stringify(first.pages) === JSON.stringify(['1', '2', '3', '4', '5']) &&
      first.current === '1' &&
      first.prevDisabled === true &&
      first.nextDisabled === false &&
      first.select === '50',
    JSON.stringify(first),
  );
  check('部品: 最初の描画では onPageChange を呼ばず、範囲を読み上げない', (await page.evaluate(() => window.__pages.length)) === 0 && (first.live ?? '') === '', first.live);
  await page.screenshot({ path: `${OUT}pagination-${tag}-bar.png` });

  // 1 ページ目は 50 行だけ: Ctrl+End はページの最後の行。
  await page.evaluate(() => window.__grid.selectCell(0, 1));
  await focusGrid(page);
  await page.keyboard.press('Control+End');
  await waitIdle(page, 200);
  const end = await activeCell(page);
  check('1 ページ目: Ctrl+End はページの最後の行(通し番号 49)で、行番号は 50', end?.row === 49 && (await rowHeaderText(page, 49)) === '50', JSON.stringify({ end, number: await rowHeaderText(page, 49) }));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('PageDown');
  await waitIdle(page);
  check('1 ページ目: ページの最後の行で ↓ / PageDown を押してもほかのページへ移らない', (await activeCell(page))?.row === 49 && (await pageInfo(page))?.page === 0);

  // 次へ: スクロールを先頭へ戻し、続きの番号。
  await clickPager(page, '.ssg-pager-button--next');
  const second = await readPager(page);
  const events = await page.evaluate(() => window.__pages);
  check(
    '次へ: 2 ページ目は 51 行目から(行番号 51・aria-rowindex 52)・スクロールは先頭',
    second.range === '51–100 / 230 行' && second.firstRowNumber === '51' && second.firstAriaRowIndex === '52' && second.scrollTop === 0,
    JSON.stringify(second),
  );
  check('次へ: onPageChange を 1 回(page 1・firstRow 50)', events.length === 1 && events[0].page === 1 && events[0].firstRow === 50, JSON.stringify(events));
  check('次へ: 行の範囲を読み上げる(aria-live)', second.live === '51–100 / 230 行', second.live);
  const movedActive = await activeCell(page);
  check('次へ: アクティブセルは新しいページの先頭の行の同じ列', movedActive?.row === 50 && movedActive.col === end?.col, JSON.stringify(movedActive));

  // 番号のボタン(最後のページ)。
  await page.locator('.ssg-pager-button--page').nth(4).click();
  await waitIdle(page, 160);
  const last = await readPager(page);
  check('番号: 5 ページ目は 201–230・次は押せない・aria-current', last.range === '201–230 / 230 行' && last.nextDisabled === true && last.current === '5', JSON.stringify(last));

  // 表示件数: 今のページの先頭の行(200)が入るページ。
  await page.evaluate(() => {
    const select = document.querySelector('.ssg-pager-size-select');
    select.value = '100';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await waitIdle(page, 160);
  const hundred = await readPager(page);
  check('表示件数: 100 にすると先頭の行(201 行目)が入る 3 ページ目', hundred.range === '201–230 / 230 行' && hundred.select === '100' && hundred.current === '3', JSON.stringify(hundred));
  await page.evaluate(() => window.__grid.setPageSize(50));
  await waitIdle(page, 160);
  check('ハンドル: setPageSize(50) で表示件数の選択も 50', (await readPager(page)).select === '50');

  // 全選択とコピーはページの中だけ。
  await page.evaluate(() => window.__grid.setPage(1));
  await waitIdle(page, 160);
  await page.evaluate(() => window.__grid.selectCell(60, 1));
  await focusGrid(page);
  await page.keyboard.press('Control+a');
  await waitIdle(page);
  const all = await page.evaluate(() => window.__grid.getSelection());
  const copied = await copyByKey(page);
  const lines = copied.split(/\r?\n/).filter((line) => line !== '');
  check('全選択: ページの中の行だけ(通し番号 50〜99)', all?.type === 'cell' && all.range.start.row === 50 && all.range.end.row === 99, JSON.stringify(all));
  check('コピー: ページの中の 50 行だけ', lines.length === 50 && lines[0].includes('item-000051'), `${lines.length} 行 / ${lines[0]}`);

  // ほかのページのセルを選ぶとそのページへ替え、セルが見える。
  await page.evaluate(() => window.__grid.selectCell(170, 2, { scrollIntoView: true }));
  await waitIdle(page, 250);
  const jumped = await page.evaluate(() => {
    const scroller = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
    const cell = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="20"] [data-ssg-col-key="name"]')?.getBoundingClientRect();
    return { page: window.__grid.getPageInfo().page, active: window.__grid.getActiveCell(), visible: cell ? cell.top >= scroller.top - 1 && cell.bottom <= scroller.bottom + 1 : false };
  });
  check('selectCell(170): 4 ページ目へ替えて、そのセルが見える', jumped.page === 3 && jumped.active?.row === 170 && jumped.visible, JSON.stringify(jumped));

  // 検索はすべてのページを探し、当たったセルのページへ。
  await page.evaluate(() => window.__setProps({ find: true }));
  await waitIdle(page);
  await page.evaluate(() => window.__grid.setPage(0));
  await waitIdle(page, 160);
  await focusGrid(page);
  await page.keyboard.press('Control+f');
  await waitIdle(page, 200);
  await page.keyboard.type('item-000222');
  await waitIdle(page, 400);
  await page.keyboard.press('Enter');
  await waitIdle(page, 300);
  const found = { info: await pageInfo(page), active: await activeCell(page) };
  check('検索: 5 ページ目の当たったセルへ替える', found.info?.page === 4 && found.active?.row === 221, JSON.stringify(found));
  await page.keyboard.press('Escape');
  await waitIdle(page);

  // 元に戻すは直したセルのページへ戻る。
  await page.evaluate(() => window.__grid.setPage(1));
  await waitIdle(page, 160);
  await page.evaluate(() => window.__grid.selectCell(55, 1));
  await focusGrid(page);
  await page.keyboard.press('F2');
  await waitIdle(page);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('直した');
  await page.keyboard.press('Enter');
  await waitIdle(page, 160);
  await page.evaluate(() => window.__grid.setPage(0));
  await waitIdle(page, 160);
  await focusGrid(page);
  await page.keyboard.press('Control+z');
  await waitIdle(page, 300);
  const undone = { info: await pageInfo(page), name: await page.evaluate(() => window.__rows()[55].name), active: await activeCell(page) };
  check('元に戻す: 直したセルのページ(2 ページ目)へ戻り、値が戻る', undone.info?.page === 1 && undone.name === 'item-000056' && undone.active?.row === 55, JSON.stringify(undone));

  // 途中のページの下端から貼っても行を足さない・最後のページでは足す。
  await page.evaluate(() => window.__grid.setPage(0));
  await waitIdle(page, 160);
  await page.evaluate(() => window.__grid.selectCell(49, 1));
  await focusGrid(page);
  await pasteText(page, 'P1\nP2\nP3');
  await waitIdle(page, 200);
  const pasted = await page.evaluate(() => ({ count: window.__rows().length, a: window.__rows()[49].name, b: window.__rows()[50].name }));
  check('貼り付け: 1 ページ目の下端から 3 行貼っても行を足さず、次のページの行は書かない', pasted.count === 230 && pasted.a === 'P1' && pasted.b === 'item-000051', JSON.stringify(pasted));
  await page.evaluate(() => window.__grid.selectCell(229, 1));
  await focusGrid(page);
  await pasteText(page, 'Q1\nQ2');
  await waitIdle(page, 200);
  const appended = await page.evaluate(() => ({ count: window.__rows().length, a: window.__rows()[229].name, b: window.__rows()[230]?.name }));
  check('貼り付け: 最後のページの下端からは今までどおり行を足す', appended.count === 231 && appended.a === 'Q1' && appended.b === 'Q2', JSON.stringify(appended));
  await page.evaluate(() => window.__setRows(window.__makeRows(230)));
  await waitIdle(page, 160);

  // 絞り込みで 1 ページ目。
  await page.evaluate(() => window.__grid.setPage(3));
  await waitIdle(page, 160);
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: 'item-0001' } }));
  await waitUntil(page, () => window.__grid.getPageInfo()?.rowCount !== 230);
  const filtered = await pageInfo(page);
  check('絞り込み: 1 ページ目へ戻る(件数は絞った数)', filtered?.page === 0 && filtered.rowCount === 100, JSON.stringify(filtered));
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '' } }));
  await waitUntil(page, () => window.__grid.getPageInfo()?.rowCount === 230);

  // エクスポートと状態。
  await page.evaluate(() => window.__grid.setPage(2));
  await waitIdle(page, 160);
  const exported = await page.evaluate(() => ({
    view: window.__grid.getExportData({ scope: 'view' }).rows.length,
    page: window.__grid.getExportData({ scope: 'page' }).rows.length,
    state: window.__grid.getState(),
    lastState: window.__events.filter((e) => e.type === 'onStateChange').at(-1)?.payload,
  }));
  check("エクスポート: 'view' は全ページ(230)、'page' は今のページ(50)", exported.view === 230 && exported.page === 50, JSON.stringify({ view: exported.view, page: exported.page }));
  check('状態: getState と onStateChange にページと 1 ページの行の数', exported.state.page === 2 && exported.state.pageSize === 50 && exported.lastState?.page === 2, JSON.stringify({ page: exported.state.page, last: exported.lastState?.page }));

  // 変更(1.15.0 の実アプリの点検 PG2-04 / PG3-02 / PG4-02): ページを替えてもページ送りの幅は変わらない。
  const navWidth = () => page.evaluate(() => Math.round(document.querySelector('.ssg-pager').getBoundingClientRect().width * 10) / 10);
  const widths = [];
  for (const target of [0, 1, 4, 2]) {
    await page.evaluate((p) => window.__grid.setPage(p), target);
    await waitIdle(page, 120);
    widths.push(await navWidth());
  }
  check('ページを替えてもページ送りの幅は同じ', widths.every((w) => w === widths[0]), JSON.stringify(widths));

  // 変更(同): 狭い表では縮める前にバーの次の段へ折り返し、760px 以下で番号のボタンを「3 / 5」に、500px 以下で行の範囲を隠す。
  const setWidth = (width) =>
    page.evaluate((w) => {
      document.querySelector('.ssg-root').style.width = w === null ? '' : `${w}px`;
    }, width);
  const overflow = () =>
    page.evaluate(() => {
      const nav = document.querySelector('.ssg-pager').getBoundingClientRect();
      const bar = document.querySelector('.ssg-bar--bottom').getBoundingClientRect();
      return Math.round(nav.right - bar.right);
    });
  await setWidth(900);
  await waitIdle(page, 200);
  const mid = await readPager(page);
  check(
    '900px: 縮めずに全部を出し、バーの中に収まる',
    mid.rangeVisible && mid.pagesVisible && mid.sizeVisible && !mid.statusVisible && (await overflow()) <= 0,
    JSON.stringify(mid),
  );
  await setWidth(700);
  await waitIdle(page, 200);
  const narrow = await readPager(page);
  check(
    '700px: 番号のボタンを「3 / 5」にし、行の範囲と表示件数は残す',
    narrow.rangeVisible && !narrow.pagesVisible && narrow.sizeVisible && narrow.statusVisible && narrow.status === '3 / 5' && narrow.prevVisible,
    JSON.stringify(narrow),
  );
  await page.screenshot({ path: `${OUT}pagination-${tag}-narrow.png` });
  await setWidth(480);
  await waitIdle(page, 200);
  const narrower = await readPager(page);
  check(
    '480px: 行の範囲も隠す(表示件数は残す)',
    !narrower.rangeVisible && narrower.statusVisible && narrower.sizeVisible && (await overflow()) <= 0,
    JSON.stringify(narrower),
  );
  await setWidth(null);
  await waitIdle(page, 200);
  const wide = await readPager(page);
  check('広い表に戻すと全部を出す', wide.rangeVisible && wide.pagesVisible && wide.sizeVisible && !wide.statusVisible, JSON.stringify(wide));

  // 追加(1.15.0 の実アプリの点検 PG4-03): › で最後のページへ移って押せなくなったら、今のページの番号のボタンへフォーカス。
  await page.evaluate(() => window.__grid.setPage(3));
  await waitIdle(page, 150);
  await page.focus('.ssg-pager-button--next');
  await page.keyboard.press('Enter');
  await waitIdle(page, 200);
  const focused = await page.evaluate(() => {
    const el = document.activeElement;
    return { cls: el?.className ?? null, text: el?.textContent ?? null, current: el?.getAttribute('aria-current') ?? null };
  });
  check('› で最後のページへ: フォーカスは今のページの番号のボタンへ', focused.current === 'page' && focused.text === '5', JSON.stringify(focused));
  await page.evaluate(() => window.__grid.setPage(2));
  await waitIdle(page, 150);

  // 下部バーを出さない表: 表の下の帯(同じ幅で縮める)。
  await page.evaluate(() => window.__setProps({ showBottomBar: false }));
  await waitIdle(page, 200);
  const band = await readPager(page);
  const bandBox = await page.evaluate(() => {
    const band = document.querySelector('.ssg-pager-band')?.getBoundingClientRect();
    const shell = document.querySelector('.ssg-shell')?.getBoundingClientRect();
    return band && shell ? { bandTop: Math.round(band.top), shellBottom: Math.round(shell.bottom) } : null;
  });
  check('帯: 下部バーを出さない表は表の下の帯にページ送り', band.band && band.variant === 'band' && bandBox !== null && bandBox.bandTop >= bandBox.shellBottom - 1, JSON.stringify({ band, bandBox }));
  await setWidth(800);
  await waitIdle(page, 200);
  check('帯: 800px ではまだ全部を出す', (await readPager(page)).pagesVisible);
  await setWidth(600);
  await waitIdle(page, 200);
  const bandNarrow = await readPager(page);
  check('帯: 600px では「3 / 5」と行の範囲', !bandNarrow.pagesVisible && bandNarrow.statusVisible && bandNarrow.rangeVisible, JSON.stringify(bandNarrow));
  await page.screenshot({ path: `${OUT}pagination-${tag}-band.png` });
  await setWidth(null);
  await page.evaluate(() => window.__setProps({ showBottomBar: true, theme: 'dark' }));
  await waitIdle(page, 250);
  const dark = await page.evaluate(() => {
    const current = document.querySelector('.ssg-pager-button[aria-current="page"]');
    const other = document.querySelector('.ssg-pager-button--page:not([aria-current])');
    return current && other ? { current: getComputedStyle(current).backgroundColor, other: getComputedStyle(other).backgroundColor } : null;
  });
  check('ダーク: 今のページのボタンはほかと違う背景', dark !== null && dark.current !== dark.other, JSON.stringify(dark));
  await page.screenshot({ path: `${OUT}pagination-${tag}-dark.png` });

  check('ページ送り: ページの例外なし', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors).slice(0, 3).join(' / '));
  await close();
}

// ── 入力行は最後のページだけ ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=120&nr=1', viewport: { width: 1400, height: 800 } });
  await page.evaluate(() => window.__setProps({ pagination: { pageSize: 50 } }));
  await waitIdle(page, 200);
  const onFirst = await page.evaluate(() => document.querySelector('[data-ssg-new-row]') !== null);
  await page.evaluate(() => window.__grid.setPage(2));
  await waitIdle(page, 200);
  const onLast = await page.evaluate(() => document.querySelector('[data-ssg-new-row]') !== null);
  check('入力行: 1 ページ目には出さず、最後のページにだけ出す', !onFirst && onLast, JSON.stringify({ onFirst, onLast }));
  check('入力行: ページの例外なし', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors).slice(0, 3).join(' / '));
  await close();
}

// ── autoPageSize ──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=230', viewport: { width: 1200, height: 700 } });
  await page.evaluate(() => window.__setProps({ height: 500 }));
  await waitIdle(page, 200);
  await page.evaluate(() => {
    window.__pages = [];
    window.__setProps({ pagination: { autoPageSize: true }, onPageChange: (info) => window.__pages.push(info) });
  });
  await waitIdle(page, 300);
  const auto = await page.evaluate(() => {
    const scroller = document.querySelector('.ssg-scroll-container');
    const row = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="0"]');
    const header = document.querySelector('.ssg-header-row, .ssg-header')?.getBoundingClientRect().height ?? 0;
    return {
      info: window.__grid.getPageInfo(),
      rowHeight: row?.getBoundingClientRect().height ?? 0,
      clientHeight: scroller.clientHeight,
      scrollHeight: scroller.scrollHeight,
      header,
      select: document.querySelector('.ssg-pager-size-select') !== null,
      pages: window.__pages.length,
    };
  });
  check(
    'autoPageSize: 本体の高さに収まる行の数を 1 ページにし、縦のスクロールは出ない・表示件数は出さない',
    auto.info !== null && auto.info.pageSize >= 5 && auto.scrollHeight <= auto.clientHeight + 1 && !auto.select,
    JSON.stringify(auto),
  );
  check('autoPageSize: 付けたときに onPageChange を呼ばない', auto.pages === 0, String(auto.pages));
  await page.evaluate(() => window.__grid.setPage(3));
  await waitIdle(page, 200);
  const before = await pageInfo(page);
  await page.evaluate(() => window.__setProps({ height: 680 }));
  await waitIdle(page, 400);
  const after = await pageInfo(page);
  check(
    'autoPageSize: 表が高くなると 1 ページの行の数を数え直し、前の先頭の行が入るページへ',
    after !== null && before !== null && after.pageSize > before.pageSize && after.firstRow <= before.firstRow && before.firstRow < after.firstRow + after.pageSize,
    JSON.stringify({ before, after }),
  );
  check('autoPageSize: ページの例外なし', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors).slice(0, 3).join(' / '));
  await close();
}

// ── serverSide + ページ送り ──
{
  const { page, pageErrors, close } = await open('ssrm', { viewport: { width: 1400, height: 800 } });
  await page.evaluate(() => window.__setProps({ pagination: { pageSize: 50 }, enableRowSelection: false }));
  await waitUntil(page, () => document.querySelectorAll('[data-skeleton-row]').length === 0 && window.__grid.getPageInfo()?.rowCount > 0);
  const callsBefore = await page.evaluate(() => {
    window.__ssrm.latency = 1500;
    return window.__ssrm.calls.length;
  });
  await page.evaluate(() => window.__grid.setPage(20));
  await waitIdle(page, 250);
  const skeleton = await page.evaluate(() => {
    const row = document.querySelector('[data-skeleton-row][data-pane="left"], [data-skeleton-row]');
    return { number: row?.querySelector('.ssg-row-header-cell')?.textContent?.trim() ?? null, aria: row?.getAttribute('aria-rowindex') ?? null };
  });
  check('serverSide: 読み込み中の行の行番号も通し番号(21 ページ目は 1001 から)', skeleton.number === '1001' && skeleton.aria === '1002', JSON.stringify(skeleton));
  await waitUntil(page, () => document.querySelectorAll('[data-skeleton-row]').length === 0, undefined, 6000);
  const loaded = await readPager(page);
  check('serverSide: 届いた行も通し番号', loaded.firstRowNumber === '1001' && loaded.range?.startsWith('1001–1050'), JSON.stringify(loaded));
  const calls = await page.evaluate((from) => window.__ssrm.calls.slice(from).map((c) => [c.startIndex, c.endIndex]), callsBefore);
  check('serverSide: ページを替えた後に取りに行く範囲は今のページの行を含むブロックだけ', calls.length > 0 && calls.every(([start, endIndex]) => start <= 1000 && endIndex >= 1050 && start >= 900), JSON.stringify(calls));
  check('serverSide: ページの例外なし', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors).slice(0, 3).join(' / '));
  await close();
}

// ── 読み込み中(loading)──
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=60', viewport: { width: 1200, height: 700 } });
  await page.evaluate(() => {
    window.__setRows([]);
    window.__setProps({ loading: true });
  });
  await waitIdle(page, 250);
  const empty = await page.evaluate(() => {
    const skeletons = Array.from(document.querySelectorAll('[data-skeleton-row][data-pane="center"]'));
    const scroller = document.querySelector('.ssg-scroll-container');
    const rowHeight = skeletons[0]?.getBoundingClientRect().height ?? 0;
    return {
      count: skeletons.length,
      expected: rowHeight > 0 ? Math.ceil((scroller.clientHeight - 40) / rowHeight) : -1,
      hidden: skeletons.every((row) => row.getAttribute('aria-hidden') === 'true' && !row.hasAttribute('role')),
      root: document.querySelector('.ssg-root')?.classList.contains('ssg-root--loading') ?? false,
      busy: document.querySelector('[role="grid"]')?.getAttribute('aria-busy') ?? null,
      emptyState: document.querySelector('.ssg-empty-state') !== null,
      bar: document.querySelector('.ssg-bar--bottom')?.textContent ?? '',
    };
  });
  check('行が無い読み込み中: 本体の高さぶんの骨組みの行(読み上げない)', empty.count >= empty.expected && empty.expected > 0 && empty.hidden, JSON.stringify(empty));
  check('行が無い読み込み中: ルートに .ssg-root--loading・表に aria-busy・空の表の文は出さない', empty.root && empty.busy === 'true' && !empty.emptyState, JSON.stringify(empty));
  check('行が無い読み込み中: 下部バーに「読み込み中」', empty.bar.includes('読み込み中'), empty.bar);
  await page.screenshot({ path: `${OUT}pagination-${tag}-loading-empty.png` });
  await page.evaluate(() => {
    window.__setRows(window.__makeRows(60));
    window.__setProps({ loading: false });
  });
  await waitIdle(page, 250);
  const arrived = await page.evaluate(() => ({
    skeletons: document.querySelectorAll('[data-skeleton-row]').length,
    root: document.querySelector('.ssg-root')?.classList.contains('ssg-root--loading') ?? false,
    rows: document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]').length,
  }));
  check('行が届いて loading を外す: 骨組みを消して行を描く', arrived.skeletons === 0 && !arrived.root && arrived.rows > 0, JSON.stringify(arrived));

  // 直してから読み込み直し: 面と線・編集と元に戻すを止める・選択とコピーはできる。
  await page.evaluate(() => window.__grid.selectCell(2, 1));
  await focusGrid(page);
  await page.keyboard.press('F2');
  await waitIdle(page);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('読み込む前');
  await page.keyboard.press('Enter');
  await waitIdle(page, 160);
  await page.evaluate(() => window.__setProps({ loading: true }));
  await waitIdle(page, 250);
  const reloading = await page.evaluate(() => {
    const veil = document.querySelector('.ssg-refetch-veil');
    const bar = document.querySelector('.ssg-refetch-bar');
    const header = document.querySelector('.ssg-header-cell')?.getBoundingClientRect();
    const shellTop = document.querySelector('.ssg-shell')?.getBoundingClientRect().top ?? 0;
    return {
      veil: veil !== null,
      veilOpacity: veil ? getComputedStyle(veil).opacity : null,
      bar: bar !== null,
      barTop: bar ? Math.round(bar.getBoundingClientRect().top - shellTop) : null,
      headerBottom: header ? Math.round(header.bottom - shellTop) : null,
      rows: document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]').length,
      busy: document.querySelector('[role="grid"]')?.getAttribute('aria-busy') ?? null,
    };
  });
  check('行がある読み込み中: 行を残したまま薄くする面と、列見出しのすぐ下の線', reloading.veil && reloading.bar && reloading.barTop === reloading.headerBottom && reloading.rows > 0 && reloading.busy === 'true', JSON.stringify(reloading));
  await page.evaluate(() => window.__grid.selectCell(3, 1));
  await focusGrid(page);
  await page.keyboard.press('Enter');
  await waitIdle(page, 120);
  const editorOpen = await page.evaluate(() => document.querySelector('.ssg-cell-editor-input') !== null);
  await page.keyboard.press('x');
  await waitIdle(page, 120);
  const typedOpen = await page.evaluate(() => document.querySelector('.ssg-cell-editor-input') !== null);
  check('行がある読み込み中: Enter でも打ち始めでもエディタが開かない', !editorOpen && !typedOpen, JSON.stringify({ editorOpen, typedOpen }));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  await waitIdle(page, 200);
  check('行がある読み込み中: 元に戻すは効かない', (await page.evaluate(() => window.__rows()[2].name)) === '読み込む前');
  await page.keyboard.press('Shift+ArrowDown');
  await waitIdle(page);
  const copiedWhileLoading = await copyByKey(page);
  check('行がある読み込み中: 選択とコピーはできる', copiedWhileLoading.split(/\r?\n/).filter((line) => line !== '').length === 2, copiedWhileLoading);
  await page.screenshot({ path: `${OUT}pagination-${tag}-loading-rows.png` });
  await page.evaluate(() => window.__setProps({ loading: false }));
  await waitIdle(page, 200);
  await focusGrid(page);
  await page.keyboard.press('Control+z');
  await waitIdle(page, 250);
  const afterLoading = await page.evaluate(() => ({ name: window.__rows()[2].name, veil: document.querySelector('.ssg-refetch-veil') !== null }));
  check('loading を外すと面が消え、積んでいた元に戻すが効く', !afterLoading.veil && afterLoading.name === 'item-000003', JSON.stringify(afterLoading));

  // ページ送りと一緒: 件数の所に「読み込み中」。
  await page.evaluate(() => {
    window.__setRows([]);
    window.__setProps({ loading: true, pagination: { pageSize: 20 } });
  });
  await waitIdle(page, 250);
  const pagedLoading = await page.evaluate(() => ({
    chip: document.querySelector('.ssg-bar-chip--loading')?.textContent ?? null,
    pager: document.querySelector('nav.ssg-pager') !== null,
    skeletons: document.querySelectorAll('[data-skeleton-row][data-pane="center"]').length,
    range: document.querySelector('.ssg-pager-range > span')?.textContent ?? null,
    topChip: document.querySelector('.ssg-bar--top .ssg-bar-chip--loading')?.textContent ?? null,
    live: document.querySelector('nav.ssg-pager [aria-live]')?.textContent ?? null,
  }));
  check('ページ送りと一緒: 件数の所に「読み込み中」・ページ送りと骨組み', pagedLoading.chip === '読み込み中' && pagedLoading.pager && pagedLoading.skeletons > 0, JSON.stringify(pagedLoading));
  // 追加(1.15.0 の実アプリの点検 PG1-06 ほか): 行の範囲と上部バーの件数も「読み込み中」で、「0 行」を読み上げない。
  check('行が無い読み込み中: ページ送りの行の範囲と上部バーの件数も「読み込み中」', pagedLoading.range === '読み込み中' && pagedLoading.topChip === '読み込み中' && pagedLoading.live === '', JSON.stringify(pagedLoading));
  check('読み込み中: ページの例外なし', unexpectedPageErrors(pageErrors).length === 0, unexpectedPageErrors(pageErrors).slice(0, 3).join(' / '));
  await close();
}

summary();
await sleep(10);
process.exit(0);