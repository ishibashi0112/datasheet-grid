// 追加(1.12.0 / 検索と置換・書式つきのコピー): find={{ replace: true }}・copyFormat="rich"・copyHeaders の実ブラウザでの確かめ。
//   どれも opt-in なので、`?s=basic&n=40` を開いてから __setProps で付ける。
//   置換:
//   - Ctrl+F は置換の段を閉じた形・Ctrl+H は開いた形(検索バーの中の Ctrl+H も)・▸ で開け閉め・Esc で閉じてグリッドへ。
//   - 置換後の欄の Enter で今の当たりを置換して次へ・すべて置換は onRowsChange 1 回・元に戻す 1 回・結果の知らせ。
//   - 変更できないセル(自作のエディタ・数値の列・readOnly の列)は飛ばし、印はそのまま・知らせ「N 件は置換できないため飛ばしました」。
//   - 選択の列は候補の名前のときだけ書く(値へ)。「選んだ範囲だけ」の薄い色・その中だけを置換・1 セルでは知らせ。
//   - 読み取り専用の表と serverSide の表は置換の欄を出さない(serverSide は開発時に警告)。ハンドルの openFind({ replace: true }) の
//     すぐ後の replaceAll(サイトのデモのボタンと同じ)・replaceNext。英語(?lang=en)の文言。
//   書式つきのコピー:
//   - Ctrl+C で text/plain(今までの TSV と同じ)と text/html(表)を書く(書いた道 = clipboard.write / copy イベント / writeText を記録)。
//     contenteditable へ実際に Ctrl+V で貼る(Chromium は本物のクリップボードも navigator.clipboard.read() で読む)。
//     ClipboardItem を消して、無いブラウザ(Firefox 126 まで)の copy イベントの道も見る。
//   - 見出しの行と列のグループの段(rowspan / colspan)・罫線と寄せ・文字の列の mso-number-format・チップとカラースケールの色
//     (ライトの既定値の #hex)・ダークの表でもライトの色・切り取りは見出し無し・同じ表へすぐ貼り直すと見出しを飛ばす・
//     見え方が変わった後もコピーした文字そのものなら見出しを飛ばす・20,000 セルを超えると TSV だけ・既定(text)は今までどおり writeText だけ。
//   Solid 版は SSG_AUDIT_FRAMEWORK=solid HARNESS_BASE=http://127.0.0.1:5179/。スクリーンショットは .out/replace-copy-<版>-<ブラウザ>.png。
import { open, check, skip, summary, waitIdle, unexpectedPageErrors, cell, events, clearEvents, pasteText, BROWSER, FRAMEWORK, OUT } from './pw.mjs';

const rowsChanges = async (page) => (await events(page, 'onRowsChange')).length;
const until = async (read, ok, timeout = 3000) => {
  const start = Date.now();
  let value = await read();
  while (!ok(value) && Date.now() - start < timeout) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    value = await read();
  }
  return value;
};
const column = (page, key) => page.evaluate((k) => window.__rows().map((row) => row[k]), key);

// 検索バーの様子。
const bar = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('.ssg-find-bar');
    const inputs = [...(root?.querySelectorAll('.ssg-find-bar-input') ?? [])];
    const toggle = root?.querySelector('.ssg-find-bar-toggle') ?? null;
    const activeElement = document.activeElement;
    return {
      open: root !== null,
      toggle: toggle !== null,
      expanded: toggle?.getAttribute('aria-expanded') === 'true',
      toggleLabel: toggle?.getAttribute('aria-label') ?? null,
      inputs: inputs.length,
      focus: activeElement === inputs[0] ? 'query' : activeElement === inputs[1] ? 'replace' : activeElement?.closest('.ssg-shell') ? 'grid' : 'other',
      count: root?.querySelector('.ssg-find-bar-count')?.textContent ?? null,
      message: root?.querySelector('.ssg-find-bar-message')?.textContent ?? null,
      scope: root?.querySelector('.ssg-find-bar-check input')?.checked ?? null,
      overlay: document.querySelectorAll('.ssg-find-scope-overlay').length,
      marks: document.querySelectorAll('.ssg-center-pane .ssg-find-mark, .ssg-right-pane .ssg-find-mark').length,
      buttonsDisabled: [...(root?.querySelectorAll('.ssg-find-bar-text-btn') ?? [])].map((button) => button.getAttribute('aria-disabled') === 'true'),
    };
  });
const typeQuery = async (page, text) => {
  await page.locator('.ssg-find-bar .ssg-find-bar-input').first().fill(text);
  await until(() => bar(page), (b) => b.count !== null && b.count !== '' && !/検索中|Searching/.test(b.count));
};
const typeReplacement = async (page, text) => {
  await page.locator('.ssg-find-bar .ssg-find-bar-input').nth(1).fill(text);
  await waitIdle(page, 80);
};
const clickText = async (page, label) => {
  // 「置換」と「すべて置換」があるので、部分一致の filter で一意になる名前(すべて置換 / Replace all)だけを渡す。
  await page.locator('.ssg-find-bar .ssg-find-bar-text-btn').filter({ hasText: label }).first().click();
};

// クリップボードへ書いたものを記録する(書く道はそのまま動かす。失敗はそのまま失敗)。Chromium 以外の代役(pw.mjs の CLIPBOARD_SHIM)
//   の上に重ねる。copy イベントの setData は DataTransfer.prototype.setData を包んで拾う(グリッドの copy の受け口は
//   stopImmediatePropagation するので、window の capture で記録の箱を作っておく)。
const installClipboardRecorder = (page) =>
  page.evaluate(() => {
    if (window.__clipRecorder) return;
    window.__clipRecorder = true;
    window.__clip = [];
    const clip = navigator.clipboard;
    if (clip?.write) {
      const write = clip.write.bind(clip);
      clip.write = async (items) => {
        const record = { via: 'write', types: {}, ok: null };
        window.__clip.push(record);
        for (const item of items) {
          for (const type of item.types) record.types[type] = await (await item.getType(type)).text();
        }
        try {
          const result = await write(items);
          record.ok = true;
          return result;
        } catch (error) {
          record.ok = false;
          throw error;
        }
      };
    }
    if (clip?.writeText) {
      const writeText = clip.writeText.bind(clip);
      clip.writeText = async (text) => {
        const record = { via: 'writeText', types: { 'text/plain': String(text) }, ok: null };
        window.__clip.push(record);
        try {
          const result = await writeText(text);
          record.ok = true;
          return result;
        } catch (error) {
          record.ok = false;
          throw error;
        }
      };
    }
    let current = null;
    window.addEventListener(
      'copy',
      (event) => {
        if (!event.isTrusted) return;
        current = { via: 'copy-event', types: {}, ok: true };
        window.__clip.push(current);
      },
      true,
    );
    const setData = DataTransfer.prototype.setData;
    DataTransfer.prototype.setData = function (type, value) {
      if (current) current.types[type] = String(value);
      return setData.call(this, type, value);
    };
    document.addEventListener('copy', () => queueMicrotask(() => { current = null; }), true);
  });
// 最後に書けた記録(ok が true。copy イベントは types が空でないとき)。
const lastWrite = (page) =>
  until(
    () => page.evaluate(() => [...window.__clip].reverse().find((r) => r.ok === true && Object.keys(r.types).length > 0) ?? null),
    (r) => r !== null,
    2000,
  );
const clearClip = (page) => page.evaluate(() => void (window.__clip.length = 0));

// HTML の表を読む(行ごとのセルの文字・タグ・rowspan / colspan・style)。
const readTable = (page, html) =>
  page.evaluate((source) => {
    const holder = document.createElement('div');
    holder.innerHTML = source;
    const table = holder.querySelector('table');
    if (!table) return null;
    return {
      style: table.getAttribute('style'),
      rows: [...table.rows].map((row) =>
        [...row.cells].map((c) => ({
          tag: c.tagName.toLowerCase(),
          text: c.textContent,
          rowSpan: c.rowSpan,
          colSpan: c.colSpan,
          style: c.getAttribute('style') ?? '',
        })),
      ),
    };
  }, html);
const styleValue = (style, name) => {
  const match = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`).exec(style);
  return match ? match[1].trim() : null;
};
const colIndex = (page, key) => page.evaluate((k) => window.__grid.getColIndex(k), key);
const selectRange = async (page, startRow, startKey, endRow, endKey) => {
  const [startCol, endCol] = [await colIndex(page, startKey), await colIndex(page, endKey)];
  await page.evaluate(({ startRow, startCol, endRow, endCol }) => {
    window.__grid.selectRange({ start: { row: startRow, col: startCol }, end: { row: endRow, col: endCol } });
    window.__grid.focus();
  }, { startRow, startCol, endRow, endCol });
  await waitIdle(page, 80);
};

// ════════ 1. 置換のバー(Ctrl+F / Ctrl+H / ▸ / Esc) ════════
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=40', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 400);
  await page.evaluate(() => window.__setProps({ find: { replace: true } }));
  await waitIdle(page, 200);
  await cell(page, 0, 'name').click();
  await page.keyboard.press('Control+f');
  await waitIdle(page, 200);
  {
    const b = await bar(page);
    check('Ctrl+F: 置換の段を閉じた形で開く(▸ と入力欄 1 つ・検索の欄にフォーカス)', b.open && b.toggle && !b.expanded && b.inputs === 1 && b.focus === 'query', b);
  }
  await page.keyboard.press('Control+h');
  await waitIdle(page, 200);
  {
    const b = await bar(page);
    check('検索の欄で Ctrl+H: 置換の段を開く(入力欄 2 つ・ボタン 2 つ・「選んだ範囲だけ」)', b.expanded && b.inputs === 2 && b.buttonsDisabled.length === 2 && b.scope === false, b);
    check('置換の段のボタンは当たりが無い間は止まる', b.buttonsDisabled.every(Boolean), b.buttonsDisabled);
  }
  await page.locator('.ssg-find-bar-toggle').click();
  await waitIdle(page, 150);
  {
    const b = await bar(page);
    check('▸ を押すと置換の段を閉じる(aria-expanded と名前が替わる)', !b.expanded && b.inputs === 1 && b.toggleLabel === '置換の欄を開く', b);
  }
  await page.locator('.ssg-find-bar-toggle').click();
  await waitIdle(page, 150);
  check('もう一度 ▸ で開く', (await bar(page)).expanded, await bar(page));
  await page.locator('.ssg-find-bar .ssg-find-bar-input').nth(1).click();
  await page.keyboard.press('Escape');
  await waitIdle(page, 200);
  {
    const b = await bar(page);
    check('置換後の欄で Esc: 検索バーを閉じてフォーカスはグリッドへ', !b.open && b.focus === 'grid', b);
  }
  await cell(page, 3, 'name').click();
  await page.keyboard.press('Control+h');
  await waitIdle(page, 200);
  {
    const b = await bar(page);
    check('グリッドで Ctrl+H: 置換の段を開いた形で開く', b.open && b.expanded && b.inputs === 2 && b.focus === 'query', b);
  }
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
  check('ページの例外なし(バー)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ════════ 2. 置換・すべて置換・飛ばすセル・元に戻す ════════
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=40', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 400);
  await page.evaluate(() => window.__setProps({ find: { replace: true } }));
  await waitIdle(page, 200);
  await cell(page, 0, 'name').click();
  await page.keyboard.press('Control+h');
  await waitIdle(page, 200);
  await typeQuery(page, 'note');
  const before = await column(page, 'note');
  const hits = before.filter((value) => typeof value === 'string' && value.includes('note')).length;
  {
    const b = await bar(page);
    check(`「note」の当たり ${hits} 件(1 / ${hits})・置換のボタンが押せる`, b.count === `1 / ${hits}` && b.buttonsDisabled.every((d) => !d), b);
  }
  await typeReplacement(page, 'メモ');
  await clearEvents(page);
  await page.keyboard.press('Enter');
  await waitIdle(page, 300);
  {
    const after = await column(page, 'note');
    const changed = after.map((value, i) => (value !== before[i] ? i : -1)).filter((i) => i >= 0);
    const b = await bar(page);
    check('置換後の欄の Enter: 今の当たり(行 1)を置換して次へ(onRowsChange 1 回)', changed.length === 1 && after[changed[0]] === `メモ ${changed[0]}` && (await rowsChanges(page)) === 1, { changed, value: after[changed[0]], b });
    check('置換した後の件数と知らせ', b.count === `1 / ${hits - 1}` && b.message === '1 件を置換しました', b);
    check('置換した後もフォーカスは置換後の欄', b.focus === 'replace', b.focus);
  }
  await clearEvents(page);
  await clickText(page, 'すべて置換');
  const doneBar = await until(() => bar(page), (b) => /件を置換/.test(b.message ?? ''));
  {
    const after = await column(page, 'note');
    const replacedAll = after.every((value, i) => (typeof before[i] === 'string' && before[i].startsWith('note ') ? value === `メモ ${i}` : value === before[i]));
    check(`すべて置換: 残りの ${hits - 1} 件を 1 回の変更で(onRowsChange 1 回)`, replacedAll && (await rowsChanges(page)) === 1, { n: await rowsChanges(page), sample: after.slice(0, 6) });
    check('すべて置換の知らせ「N 件を置換しました」・当たりは 0 件', doneBar.message === `${hits - 1} 件を置換しました` && doneBar.count === '0 件', doneBar);
  }
  await page.evaluate(() => window.__grid.focus());
  await page.keyboard.press('Control+z');
  await waitIdle(page, 300);
  {
    const after = await column(page, 'note');
    const ones = after.filter((value) => typeof value === 'string' && value.startsWith('メモ ')).length;
    check('元に戻す 1 回で、すべて置換の前(Enter で置換した 1 件だけが残る)', ones === 1, { ones });
  }
  await page.keyboard.press('Control+z');
  await waitIdle(page, 300);
  check('もう 1 回で最初の置換も戻る', JSON.stringify(await column(page, 'note')) === JSON.stringify(before));

  // 変更できないセル: 自作のエディタの列(custom: 'c1' / 'c10'〜'c19')と数値の列(qty)。
  await page.locator('.ssg-find-bar .ssg-find-bar-input').first().click();
  await typeQuery(page, 'c1');
  {
    const customBefore = await column(page, 'custom');
    const customHits = customBefore.filter((value) => String(value).toLowerCase().includes('c1')).length;
    await typeReplacement(page, 'X');
    await clearEvents(page);
    await page.keyboard.press('Enter');
    await waitIdle(page, 300);
    const b1 = await bar(page);
    check('自作のエディタの列の当たりで Enter: 書かずに知らせ「この列は置換できないため飛ばしました」', (await rowsChanges(page)) === 0 && b1.message === 'この列は置換できないため飛ばしました', b1);
    await clickText(page, 'すべて置換');
    const b2 = await until(() => bar(page), (b) => /飛ばしました/.test(b.message ?? '') && /件を置換/.test(b.message ?? ''));
    check(`すべて置換: 0 件を置換、${customHits} 件は置換できないため飛ばした(行は変えない)`, b2.message === `0 件を置換、${customHits} 件は置換できないため飛ばしました` && (await rowsChanges(page)) === 0, b2);
    check('飛ばしたセルの当たりは同じ印のまま残る(件数も同じ)', b2.marks > 0 && (b2.count ?? '').endsWith(`/ ${customHits}`), b2);
  }

  // 選択の列: 候補の名前「カテゴリ A」→「カテゴリ B」は値 'B' へ。候補に無い名前は飛ばす(ハーネスの列は値をそのまま出すので、
  //   サイトのデモと同じく valueFormatter で候補の名前を出す)。
  await page.evaluate(() =>
    window.__setColumns(window.__columns().map((c) => (c.key === 'category' ? { ...c, valueFormatter: ({ value }) => (value ? `カテゴリ ${value}` : '') } : c))),
  );
  await waitIdle(page, 200);
  await page.locator('.ssg-find-bar .ssg-find-bar-input').first().click();
  await typeQuery(page, 'カテゴリ A');
  {
    const categoryBefore = await column(page, 'category');
    const aCount = categoryBefore.filter((value) => value === 'A').length;
    await typeReplacement(page, 'カテゴリ Z');
    await clickText(page, 'すべて置換');
    const b1 = await until(() => bar(page), (b) => /飛ばしました/.test(b.message ?? ''));
    check(`選択の列: 候補に無い名前への置換は飛ばす(${aCount} 件)`, b1.message === `0 件を置換、${aCount} 件は置換できないため飛ばしました` && JSON.stringify(await column(page, 'category')) === JSON.stringify(categoryBefore), b1);
    await typeReplacement(page, 'カテゴリ B');
    await clickText(page, 'すべて置換');
    await until(() => bar(page), (b) => /^\d+ 件を置換しました$/.test(b.message ?? ''));
    const categoryAfter = await column(page, 'category');
    check('選択の列: 候補の名前への置換は値(B)を書く', categoryAfter.filter((value) => value === 'A').length === 0 && categoryAfter.filter((value) => value === 'B').length === aCount * 2, { a: categoryAfter.filter((v) => v === 'A').length, b: categoryAfter.filter((v) => v === 'B').length });
  }

  // 「選んだ範囲だけ」: 名前の列の行 0〜9 だけ。
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
  await cell(page, 2, 'name').click();
  await page.keyboard.press('Control+h');
  await waitIdle(page, 200);
  await page.locator('.ssg-find-bar-check input').click();
  await waitIdle(page, 200);
  {
    const b = await bar(page);
    check('1 つのセルだけで「選んだ範囲だけ」: 知らせを出して印は付けない', b.scope === false && b.message === '先に表で 2 つ以上のセルを選んでください' && b.overlay === 0, b);
  }
  // チェックボックスにフォーカスがあるときの Esc も検索バーを閉じる(入力欄と同じ)。
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
  {
    const b = await bar(page);
    check('「選んだ範囲だけ」のチェックボックスで Esc: 検索バーを閉じてフォーカスはグリッドへ', !b.open && b.focus === 'grid', b);
    if (b.open) {
      await page.locator('.ssg-find-bar .ssg-find-bar-input').first().click();
      await page.keyboard.press('Escape');
      await waitIdle(page, 150);
    }
  }
  await selectRange(page, 0, 'name', 9, 'name');
  await page.keyboard.press('Control+h');
  await waitIdle(page, 200);
  await page.locator('.ssg-find-bar-check input').click();
  await waitIdle(page, 200);
  await page.locator('.ssg-find-bar .ssg-find-bar-input').first().click();
  await page.locator('.ssg-find-bar .ssg-find-bar-input').first().click();
  await typeQuery(page, 'item-0000');
  {
    const b = await bar(page);
    const overlay = await page.evaluate(() => {
      const element = document.querySelector('.ssg-find-scope-overlay');
      if (!element) return null;
      const r = element.getBoundingClientRect();
      const first = document.querySelector('.ssg-body-row[data-row-index="0"] .ssg-body-cell[data-ssg-col-key="name"]')?.getBoundingClientRect();
      const last = document.querySelector('.ssg-body-row[data-row-index="9"] .ssg-body-cell[data-ssg-col-key="name"]')?.getBoundingClientRect();
      const bg = getComputedStyle(element).backgroundColor;
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, firstTop: first?.top, lastBottom: last?.bottom, firstLeft: first?.left, firstRight: first?.right, bg };
    });
    check('「選んだ範囲だけ」: 範囲を薄く塗る(名前の列の行 1〜10 と同じ位置)', b.scope === true && overlay !== null && Math.abs(overlay.top - overlay.firstTop) <= 2 && Math.abs(overlay.bottom - overlay.lastBottom) <= 2 && Math.abs(overlay.left - overlay.firstLeft) <= 2 && Math.abs(overlay.right - overlay.firstRight) <= 2 && overlay.bg !== 'rgba(0, 0, 0, 0)', { b, overlay });
    check('「選んだ範囲だけ」: 件数は範囲の中だけ(「item-0000」は 40 行すべてに当たるが範囲の 10 件)', b.count === '1 / 10', b.count);
    await typeReplacement(page, 'ITEM-0000');
    await clearEvents(page);
    await clickText(page, 'すべて置換');
    await until(() => bar(page), (bb) => /件を置換しました/.test(bb.message ?? ''));
    const names = await column(page, 'name');
    check('「選んだ範囲だけ」: すべて置換は範囲の中だけ(行 1〜10 が替わり行 11 は「item-000011」のまま)', names.slice(0, 10).every((name, i) => name === `ITEM-${String(i + 1).padStart(6, '0')}`) && names[10] === 'item-000011' && (await rowsChanges(page)) === 1, names.slice(0, 12));
    await page.locator('.ssg-find-bar-check input').click();
    await waitIdle(page, 150);
    const b2 = await bar(page);
    check('「選んだ範囲だけ」を外すと薄い色を消す', b2.scope === false && b2.overlay === 0, b2);
  }
  await page.screenshot({ path: `${OUT}replace-copy-${FRAMEWORK}-${BROWSER}.png` });
  check('ページの例外なし(置換)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ════════ 3. ハンドル・読み取り専用・serverSide・英語 ════════
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=40', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 400);
  await page.evaluate(() => window.__setProps({ find: { replace: true } }));
  await waitIdle(page, 200);
  await clearEvents(page);
  // サイトのデモのボタンと同じ: openFind({ query, replace: true }) のすぐ後に replaceAll。
  const result = await page.evaluate(async () => {
    window.__grid.openFind({ query: 'note 1', replace: true });
    return window.__grid.replaceAll('NOTE 1');
  });
  await waitIdle(page, 300);
  {
    const notes = await column(page, 'note');
    const expected = notes.filter((value) => typeof value === 'string' && value.startsWith('NOTE 1')).length;
    check('openFind({ query, replace: true }) のすぐ後の replaceAll: 置換して { replaced, skipped } で解決', result.replaced > 0 && result.replaced === expected && result.skipped === 0 && (await rowsChanges(page)) === 1, { result, expected });
    const b = await bar(page);
    check('openFind({ replace: true }) は置換の段を開いた形', b.open && b.expanded, b);
  }
  {
    await page.evaluate(() => window.__grid.openFind({ query: 'note 2' }));
    await until(() => bar(page), (b) => /\/ \d+/.test(b.count ?? ''));
    const r = await page.evaluate(() => window.__grid.replaceNext('NOTE 2'));
    await waitIdle(page, 200);
    const notes = await column(page, 'note');
    check('replaceNext: 今の当たりを置換して { replaced: 1 }', r.replaced === 1 && notes.filter((value) => typeof value === 'string' && value.startsWith('NOTE 2')).length === 1, { r, sample: notes.filter((v) => String(v).includes('2')).slice(0, 4) });
  }
  await page.evaluate(() => window.__grid.closeFind());
  await page.evaluate(() => window.__setProps({ readOnly: true }));
  await waitIdle(page, 200);
  await cell(page, 0, 'name').click();
  await page.keyboard.press('Control+h');
  await waitIdle(page, 200);
  {
    const b = await bar(page);
    const r = await page.evaluate(() => window.__grid.replaceAll('x'));
    check('読み取り専用の表: Ctrl+H を取らず、検索バーにも置換の欄を出さない・replaceAll は 0 件', !b.open && r.replaced === 0, { b, r });
    await page.keyboard.press('Control+f');
    await waitIdle(page, 200);
    const b2 = await bar(page);
    check('読み取り専用の表: Ctrl+F の検索バーに ▸ が無い', b2.open && !b2.toggle && b2.inputs === 1, b2);
  }
  check('ページの例外なし(ハンドル・読み取り専用)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}
{
  const { page, pageErrors, close } = await open('ssrm', { viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 800);
  await page.evaluate(() => window.__setProps({ find: { replace: true } }));
  await waitIdle(page, 300);
  await page.evaluate(() => window.__grid.openFind({ query: 'item', replace: true }));
  await waitIdle(page, 300);
  const b = await bar(page);
  const warned = pageErrors.some((e) => e.includes('find.replace does not work with serverSide'));
  check('serverSide の表: 検索だけを出し(▸ なし)、開発時に 1 回警告', b.open && !b.toggle && b.inputs === 1 && warned, { b, warned });
  check('ページの例外なし(serverSide)', unexpectedPageErrors(pageErrors, ['find の replace は serverSide']).length === 0, pageErrors);
  await close();
}
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=40&lang=en', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 400);
  await page.evaluate(() => window.__setProps({ find: { replace: true } }));
  await waitIdle(page, 200);
  await cell(page, 0, 'name').click();
  await page.keyboard.press('Control+h');
  await waitIdle(page, 200);
  await typeQuery(page, 'note 3');
  await typeReplacement(page, 'N3');
  await clickText(page, 'Replace all');
  const b = await until(() => bar(page), (bb) => (bb.message ?? '').length > 0);
  const texts = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.innerText ?? '');
  check('英語: 置換の段の文言と知らせに日本語が無い', !/[\u3000-\u303f\u3040-\u30ff\u4e00-\u9fff]/.test(texts) && /Replace/.test(texts) && b.message.length > 0, { texts, message: b.message });
  check('ページの例外なし(英語)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ════════ 3b. 実アプリの点検で直したこと(1.12.0 段 5: RC1 / RC4 / RC6) ════════
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=40', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 400);
  await page.evaluate(() => window.__setProps({ find: { replace: true } }));
  await waitIdle(page, 200);
  // 範囲を選ぶ → Ctrl+H → 打つ(最初の当たりへ移って選択は 1 セル)→ 「選んだ範囲だけ」(Excel と同じ順)。
  await selectRange(page, 0, 'name', 4, 'name');
  await page.keyboard.press('Control+h');
  await waitIdle(page, 200);
  await typeQuery(page, 'item-00000');
  await page.locator('.ssg-find-bar-check input').click();
  await waitIdle(page, 200);
  {
    const b = await bar(page);
    check('範囲を選んでから Ctrl+H → 打つ → 「選んだ範囲だけ」: 打つ前の範囲を使う(5 件)', b.scope === true && b.count === '1 / 5' && b.overlay > 0, b);
  }
  await page.locator('.ssg-find-bar-check input').click();
  await waitIdle(page, 150);
  // 「選んだ範囲だけ」を入れたら、アクティブセルは範囲の中の当たりへ移る(RC6-03)。
  await typeQuery(page, 'item-0000');
  await selectRange(page, 20, 'name', 24, 'name');
  await page.locator('.ssg-find-bar-check input').click();
  await waitIdle(page, 250);
  {
    const b = await bar(page);
    const nameCol = await colIndex(page, 'name');
    const active = await page.evaluate(() => window.__grid.getActiveCell());
    check('「選んだ範囲だけ」を入れるとアクティブセルが範囲の中の当たりへ移る(行 21)', b.scope === true && b.count === '1 / 5' && active?.row === 20 && active?.col === nameCol, { b, active, nameCol });
  }
  await page.locator('.ssg-find-bar-check input').click();
  await waitIdle(page, 150);
  // 値の変わらない置換は飛ばす。
  await page.locator('.ssg-find-bar .ssg-find-bar-input').first().click();
  await typeQuery(page, 'note 3');
  await typeReplacement(page, 'note 3');
  await clearEvents(page);
  await page.keyboard.press('Enter');
  await waitIdle(page, 250);
  {
    const b = await bar(page);
    check('値の変わらない置換は書かずに知らせ「置き換えても値が変わらないため飛ばしました」', (await rowsChanges(page)) === 0 && b.message === '置き換えても値が変わらないため飛ばしました', b);
  }
  // 最後の当たりをキーボードで置換しても、ボタンはフォーカスを持ったまま止まる(Esc でバーを閉じられる)。
  await page.locator('.ssg-find-bar .ssg-find-bar-input').first().click();
  await typeQuery(page, 'item-000040');
  await typeReplacement(page, 'LAST');
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.textContent ?? null);
  await page.keyboard.press('Enter');
  await waitIdle(page, 300);
  {
    const b = await bar(page);
    const state = await page.evaluate(() => ({ active: document.activeElement?.textContent ?? null, inBar: document.activeElement?.closest('.ssg-find-bar') !== null }));
    const names = await column(page, 'name');
    check('最後の当たりを置換ボタン(キーボード)で置換: 止まってもフォーカスはボタンのまま', focused === '置換' && names[39] === 'LAST' && b.buttonsDisabled.every(Boolean) && state.active === '置換' && state.inBar, { focused, state, b, name: names[39] });
  }
  await page.keyboard.press('Escape');
  await waitIdle(page, 150);
  {
    const b = await bar(page);
    check('止まったボタンで Esc: 検索バーを閉じてフォーカスはグリッドへ', !b.open && b.focus === 'grid', b);
  }
  // 開いたまま表へ戻ってから Ctrl+F / Ctrl+H で検索の欄へ戻る。
  await page.keyboard.press('Control+f');
  await waitIdle(page, 150);
  await typeQuery(page, 'note');
  await cell(page, 5, 'qty').click();
  await waitIdle(page, 150);
  {
    const b = await bar(page);
    check('開いたまま表のセルを押す: バーは開いたままフォーカスはグリッド', b.open && b.focus === 'grid', b);
  }
  await page.keyboard.press('Control+f');
  await waitIdle(page, 150);
  {
    const b = await bar(page);
    const selected = await page.evaluate(() => {
      const input = document.querySelector('.ssg-find-bar .ssg-find-bar-input');
      return input ? input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0) : null;
    });
    check('開いたままの Ctrl+F: 検索の欄へ戻って文字を選ぶ', b.open && b.focus === 'query' && selected === 'note', { b, selected });
  }
  await cell(page, 6, 'qty').click();
  await waitIdle(page, 150);
  await page.keyboard.press('Control+h');
  await waitIdle(page, 150);
  {
    const b = await bar(page);
    check('開いたままの Ctrl+H: 置換の段を開いて検索の欄へ', b.open && b.expanded && b.focus === 'query', b);
  }
  check('ページの例外なし(点検で直したこと)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ════════ 4. 書式つきのコピー ════════
const copyRange = async (page, key = 'c') => {
  await clearClip(page);
  await page.keyboard.press(`Control+${key}`);
  await waitIdle(page, 200);
  return lastWrite(page);
};
let lightTable = null;
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=40', viewport: { width: 1600, height: 800 } });
  await waitIdle(page, 400);
  await installClipboardRecorder(page);
  await page.evaluate(() =>
    window.__setColumns(
      window.__columns().map((c) => {
        if (c.key === 'status') return { ...c, conditionalFormat: { chips: { open: 'good', closed: 'critical', pending: 'warning' } } };
        if (c.key === 'qty') return { ...c, conditionalFormat: { colorScale: { type: 'sequential', min: 0, max: 1000 } } };
        return c;
      }),
    ),
  );
  await page.evaluate(() => window.__setProps({ copyFormat: 'rich', copyHeaders: true, columnGroups: [{ key: 'nums', title: '数と値', children: ['qty', 'price'] }] }));
  await waitIdle(page, 300);

  // 既定(text)と同じ範囲の TSV を先に取っておく(見出し無し)。
  await page.evaluate(() => window.__setProps({ copyFormat: 'text', copyHeaders: false }));
  await waitIdle(page, 150);
  await selectRange(page, 0, 'name', 2, 'status');
  const plain = await copyRange(page);
  check('既定(text): writeText だけで書く(今までどおり)', plain?.via === 'writeText' && Object.keys(plain.types).join() === 'text/plain', plain && { via: plain.via, types: Object.keys(plain.types) });
  await page.evaluate(() => window.__setProps({ copyFormat: 'text', copyHeaders: true }));
  await waitIdle(page, 150);
  const plainHeaders = await copyRange(page);
  const tsvLines = (plainHeaders?.types['text/plain'] ?? '').split('\n');
  check('copyHeaders だけ(text): 文字の先頭にグループの段と列の名前の行', tsvLines.length === 5 && tsvLines[0].split('\t')[1] === '数と値' && tsvLines[1].split('\t').slice(0, 3).join() === '名前,数量,単価' && tsvLines[2] === plain?.types['text/plain'].split('\n')[0], tsvLines.slice(0, 3));

  await page.evaluate(() => window.__setProps({ copyFormat: 'rich', copyHeaders: true }));
  await waitIdle(page, 150);
  await selectRange(page, 0, 'name', 2, 'status');
  const rich = await copyRange(page);
  check(`rich: text/plain と text/html の両方を書く(道: ${rich?.via ?? 'なし'})`, rich !== null && typeof rich.types['text/plain'] === 'string' && typeof rich.types['text/html'] === 'string', rich && { via: rich.via, types: Object.keys(rich.types) });
  check('rich: text/plain は copyHeaders の TSV と同じ', rich?.types['text/plain'] === plainHeaders?.types['text/plain'], { rich: rich?.types['text/plain']?.slice(0, 120), text: plainHeaders?.types['text/plain']?.slice(0, 120) });
  const table = rich ? await readTable(page, rich.types['text/html']) : null;
  lightTable = table;
  {
    const head0 = table?.rows[0] ?? [];
    const head1 = table?.rows[1] ?? [];
    const nameHead = head0.find((c) => c.text === '名前');
    const group = head0.find((c) => c.text === '数と値');
    check('rich: 見出しの 2 段(グループは colspan 2・グループに入らない列は rowspan 2・下の段は数量と単価)', table !== null && table.rows.length === 5 && nameHead?.tag === 'th' && nameHead.rowSpan === 2 && group?.colSpan === 2 && head1.map((c) => c.text).join() === '数量,単価', { head0: head0.map((c) => [c.text, c.rowSpan, c.colSpan]), head1: head1.map((c) => c.text) });
    check('rich: 見出しは太字で地の色(#f8fafc)・すべてのセルに罫線', /font-weight:\s*(bold|700)/.test(nameHead?.style ?? '') && styleValue(nameHead?.style ?? '', 'background') === '#f8fafc' && table.rows.every((row) => row.every((c) => /border:1px solid/.test(c.style))), nameHead?.style);
    const body = table?.rows[2] ?? [];
    const keys = await page.evaluate(() => {
      const all = window.__columns().filter((c) => c.visible !== false).map((c) => c.key);
      const start = all.indexOf('name');
      const end = all.indexOf('status');
      return all.slice(start, end + 1);
    });
    const byKey = Object.fromEntries(keys.map((k, i) => [k, body[i]]));
    const rowsNow = await page.evaluate(() => window.__rows().slice(0, 3));
    const screenText = await page.evaluate(() => ['name', 'qty', 'category', 'note'].map((key) => document.querySelector(`.ssg-body-row[data-row-index="1"] .ssg-body-cell[data-ssg-col-key="${key}"]`)?.textContent?.trim()));
    const row1 = table?.rows[3] ?? [];
    const htmlText = ['name', 'qty', 'category', 'note'].map((key) => row1[keys.indexOf(key)]?.text?.trim());
    check('rich: セルの文字は画面と同じ(名前・数量・カテゴリ・備考)', JSON.stringify(htmlText) === JSON.stringify(screenText) && byKey.name?.text === rowsNow[0].name, { htmlText, screenText });
    check('rich: 文字の列(名前)は mso-number-format の文字列・数値の列(数量)には付けない', /mso-number-format:"\\@"/.test(byKey.name?.style ?? '') && !/mso-number-format/.test(byKey.qty?.style ?? ''), { name: byKey.name?.style, qty: byKey.qty?.style });
    check('rich: 寄せは列の align(数量は右・有効は中央)', styleValue(byKey.qty?.style ?? '', 'text-align') === 'right' && styleValue(byKey.active?.style ?? '', 'text-align') === 'center', { qty: byKey.qty?.style, active: byKey.active?.style });
    const status = byKey.status;
    const expectedChip = { open: ['#dcfce7', '#14703a'], closed: ['#fee2e2', '#b91c1c'], pending: ['#fef3c7', '#a14a0b'] }[rowsNow[0].status];
    check(`rich: チップの色(${rowsNow[0].status})はライトの既定値の背景と文字の色`, styleValue(status?.style ?? '', 'background') === expectedChip[0] && styleValue(status?.style ?? '', 'color') === expectedChip[1], status?.style);
    const qtyStyle = row1[keys.indexOf('qty')]?.style ?? '';
    check('rich: カラースケールの背景を #rrggbb で書き、文字はセルの文字の色(行 2 の数量)', rowsNow[1].qty !== null && /^#[0-9a-f]{6}$/.test(styleValue(qtyStyle, 'background') ?? '') && styleValue(qtyStyle, 'color') === '#0f172a', qtyStyle);
    const escaped = rich.types['text/html'];
    check('rich: 表の地と文字の色は書かない(table の style は罫線のつなぎと文字の大きさだけ)', table.style === 'border-collapse:collapse;font-size:13px' && !/<td[^>]*style='[^']*background:#ffffff/.test(escaped), table.style);
  }

  // Chromium は本物のクリップボードを読み、contenteditable へ実際に貼る。
  if (BROWSER === 'chromium') {
    const real = await page.evaluate(async () => {
      const items = await navigator.clipboard.read();
      const out = {};
      for (const item of items) for (const type of item.types) out[type] = await (await item.getType(type)).text();
      return out;
    });
    check('Chromium: 本物のクリップボードに text/html の表と text/plain', /<table/.test(real['text/html'] ?? '') && real['text/plain'] === rich?.types['text/plain'], { types: Object.keys(real) });
  } else {
    skip('本物のクリップボードを navigator.clipboard.read() で読む', 'テストから読む許可を渡せない');
  }
  {
    await page.evaluate(() => {
      const box = document.createElement('div');
      box.id = 'paste-box';
      box.contentEditable = 'true';
      box.style.cssText = 'position:fixed;left:8px;bottom:8px;width:600px;height:160px;overflow:auto;background:#fff;border:1px dashed #999;z-index:9999';
      document.body.appendChild(box);
    });
    await page.locator('#paste-box').click();
    await page.keyboard.press('Control+v');
    await waitIdle(page, 400);
    const pasted = await page.evaluate(() => {
      const box = document.getElementById('paste-box');
      const td = [...box.querySelectorAll('td')].find((c) => /^(open|closed|pending)$/.test(c.textContent.trim()));
      return { tables: box.querySelectorAll('table').length, cells: box.querySelectorAll('td, th').length, chipBg: td ? getComputedStyle(td).backgroundColor : null, text: box.innerText.slice(0, 60) };
    });
    if (pasted.tables > 0) {
      check('contenteditable へ Ctrl+V: 罫線と色の付いた表になる(チップのセルに背景)', pasted.cells >= 20 && pasted.chipBg !== null && pasted.chipBg !== 'rgba(0, 0, 0, 0)', pasted);
    } else if (BROWSER === 'chromium') {
      check('contenteditable へ Ctrl+V: 罫線と色の付いた表になる(チップのセルに背景)', false, pasted);
    } else {
      skip('contenteditable へ Ctrl+V で表を貼る', `WebDriver の Ctrl+V で OS のクリップボードの表が貼られない(${JSON.stringify(pasted)})`);
    }
    await page.evaluate(() => document.getElementById('paste-box')?.remove());
  }

  // 同じ表へ貼り直すと見出しを飛ばす(並べ替えて見え方が変わった後も、コピーした文字そのものなら飛ばす。1.12.0 の RC2-02)。
  await selectRange(page, 0, 'name', 1, 'name');
  const two = await copyRange(page);
  await cell(page, 20, 'name').click();
  await clearEvents(page);
  await pasteText(page, two?.types['text/plain'] ?? '');
  await waitIdle(page, 250);
  {
    const names = await column(page, 'name');
    check('見出しつきのコピーを同じ表へすぐ貼る: 見出しの行を飛ばして値だけ(行 21・22 に行 1・2 の名前)', names[20] === names[0] && names[21] === names[1] && names[22] === 'item-000023', names.slice(19, 23));
  }
  await selectRange(page, 0, 'name', 1, 'name');
  const again = await copyRange(page);
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'id', direction: 'desc' }] }));
  await waitIdle(page, 300);
  // id の降順で、ビューの行 5 は id 35。
  await cell(page, 5, 'name').click();
  await pasteText(page, again?.types['text/plain'] ?? '');
  await waitIdle(page, 250);
  {
    const pasted = await page.evaluate(() => [35, 34, 33].map((id) => window.__rows().find((r) => r.id === id)?.name));
    check('並べ替えて見え方が変わった後に貼る: コピーした文字そのものなので見出しの行は飛ばす', pasted[0] === 'item-000001' && pasted[1] === 'item-000002' && pasted[2] === 'item-000033', pasted);
  }
  await page.evaluate(() => window.__grid.applyState({ sort: [] }));
  await waitIdle(page, 300);

  // 切り取り: 書式つきの表は書くが見出しは入れない。
  await selectRange(page, 4, 'note', 5, 'note');
  const notesBefore = (await column(page, 'note')).slice(4, 6);
  const cut = await copyRange(page, 'x');
  {
    const cutTable = cut ? await readTable(page, cut.types['text/html'] ?? '') : null;
    check('切り取り: text/plain は見出し無し・書式つきの表も書く(th 無し)', cut?.types['text/plain'] === notesBefore.join('\n') && cutTable !== null && cutTable.rows.every((row) => row.every((c) => c.tag === 'td')), { plain: cut?.types['text/plain'], rows: cutTable?.rows.length });
  }
  await page.evaluate(() => window.__grid.undo());
  await waitIdle(page, 200);

  // ダークの表からのコピーもライトの色。
  await page.evaluate(() => window.__setProps({ theme: 'dark' }));
  await waitIdle(page, 300);
  await selectRange(page, 0, 'name', 2, 'status');
  const dark = await copyRange(page);
  {
    const darkTable = dark ? await readTable(page, dark.types['text/html'] ?? '') : null;
    const cellBg = await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-body-cell')).backgroundColor);
    const same = darkTable !== null && lightTable !== null && JSON.stringify(darkTable.rows.slice(0, 2).map((r) => r.map((c) => c.style))) === JSON.stringify(lightTable.rows.slice(0, 2).map((r) => r.map((c) => c.style)));
    const darkStatus = darkTable?.rows[2]?.at(-1)?.style ?? '';
    const lightStatus = lightTable?.rows[2]?.at(-1)?.style ?? '';
    check('ダークの表: 見出しとチップの色はライトの表からのコピーと同じ', same && darkStatus === lightStatus, { cellBg, darkStatus, lightStatus });
  }
  await page.evaluate(() => window.__setProps({ theme: undefined }));
  await waitIdle(page, 200);

  // ClipboardItem の無いブラウザ(Firefox 126 まで)の道: copy イベント(execCommand('copy'))で両方を書き、実際に貼れる。
  await page.evaluate(() => {
    window.__savedClipboardItem = window.ClipboardItem;
    Object.defineProperty(window, 'ClipboardItem', { value: undefined, configurable: true, writable: true });
  });
  await selectRange(page, 0, 'name', 2, 'status');
  const viaEvent = await copyRange(page);
  check(`ClipboardItem が無いとき: copy イベントで text/plain と text/html を書く(道: ${viaEvent?.via ?? 'なし'})`, viaEvent?.via === 'copy-event' && /<table/.test(viaEvent.types['text/html'] ?? '') && viaEvent.types['text/plain'] === rich?.types['text/plain'], viaEvent && { via: viaEvent.via, types: Object.keys(viaEvent.types) });
  {
    await page.evaluate(() => {
      const box = document.createElement('div');
      box.id = 'paste-box';
      box.contentEditable = 'true';
      box.style.cssText = 'position:fixed;left:8px;bottom:8px;width:600px;height:160px;overflow:auto;background:#fff;border:1px dashed #999;z-index:9999';
      document.body.appendChild(box);
    });
    await page.locator('#paste-box').click();
    await page.keyboard.press('Control+v');
    await waitIdle(page, 400);
    const pasted = await page.evaluate(() => ({ tables: document.getElementById('paste-box').querySelectorAll('table').length }));
    check('ClipboardItem が無いとき: contenteditable へ Ctrl+V で表が貼れる', pasted.tables === 1, pasted);
    await page.evaluate(() => document.getElementById('paste-box')?.remove());
  }
  {
    // copy イベントの受け口が残っていない: 入力欄のふつうのコピーはその文字のまま。
    await page.evaluate(() => {
      const input = document.createElement('input');
      input.id = 'copy-input';
      input.value = 'ふつうの文字';
      input.style.cssText = 'position:fixed;left:8px;top:8px;z-index:9999';
      document.body.appendChild(input);
    });
    await page.locator('#copy-input').click();
    await page.evaluate(() => document.getElementById('copy-input').select());
    await clearClip(page);
    await page.keyboard.press('Control+c');
    await waitIdle(page, 200);
    const records = await page.evaluate(() => window.__clip.map((r) => ({ via: r.via, types: Object.keys(r.types) })));
    check('コピーの後に copy イベントの受け口が残らない(入力欄のコピーに表を書かない)', records.every((r) => !r.types.includes('text/html')), records);
    await page.evaluate(() => document.getElementById('copy-input')?.remove());
  }
  await page.evaluate(() => {
    Object.defineProperty(window, 'ClipboardItem', { value: window.__savedClipboardItem, configurable: true, writable: true });
  });
  check('ページの例外なし(書式つきのコピー)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

// ════════ 5. 多いとき(20,000 セルを超える)・機能の無い /lite は無いので本体の上限だけ ════════
{
  const { page, pageErrors, close } = await open('basic', { query: 'n=2500', viewport: { width: 1400, height: 800 } });
  await waitIdle(page, 500);
  await installClipboardRecorder(page);
  await page.evaluate(() => window.__setProps({ copyFormat: 'rich' }));
  await waitIdle(page, 200);
  const cols = await page.evaluate(() => [window.__grid.getColIndex('id'), window.__grid.getColIndex('status')]);
  const cells = (endRow) => endRow * (cols[1] - cols[0] + 1);
  // 20,000 セル以下(1,800 行 × 11 列 = 19,800)は表を書く。
  await selectRange(page, 0, 'id', 1799, 'status');
  const under = await copyRange(page);
  check(`20,000 セル以下(${cells(1800)} セル)は表も書く`, typeof under?.types['text/html'] === 'string' && under.types['text/plain'].split('\n').length === 1800, under && { via: under.via, types: Object.keys(under.types) });
  await page.keyboard.press('Escape');
  await selectRange(page, 0, 'id', 2499, 'status');
  const over = await copyRange(page);
  check(`20,000 セルを超える(${cells(2500)} セル)と TSV だけ(writeText)`, over?.via === 'writeText' && over.types['text/html'] === undefined && over.types['text/plain'].split('\n').length === 2500, over && { via: over.via, types: Object.keys(over.types) });
  check('ページの例外なし(多いとき)', unexpectedPageErrors(pageErrors).length === 0, pageErrors);
  await close();
}

summary();