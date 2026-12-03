// シナリオ B: 飛ばすセル(受注番号・数量・計算列)と担当(select + valueFormatter)・状態(select)の置換
const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  const before = await h.rows(page);
  await h.clickCell(page, 'SO-26-00002', 'customer');
  // 1. 受注番号だけに当たる
  await h.openReplace(page, 'SO-26-0001', 'X');
  log('1 受注番号:', await h.findState(page));
  await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  log('  置換(Enter)後:', await h.findState(page), '差分:', h.diff(before, await h.rows(page)).length);
  await h.replaceAllBtn(page);
  log('  すべて置換後:', await h.findState(page), '差分:', h.diff(before, await h.rows(page)).length);
  await h.shot(page, 'b-skip-id');
  // 2. 数量 176
  await h.openReplace(page, '176', '180');
  log('2 数量 176:', await h.findState(page));
  await h.replaceAllBtn(page);
  log('  すべて置換後:', await h.findState(page), '差分:', h.diff(before, await h.rows(page)));
  await h.shot(page, 'b-skip-qty');
  // 3. 担当 佐藤 花子 → 鈴木 一郎(候補どうし)
  const r0 = await h.rows(page);
  const e001 = r0.filter(r => r.rep === 'E001').length, e001note = r0.filter(r => r.note.includes('佐藤 花子')).length;
  await h.openReplace(page, '佐藤 花子', '鈴木 一郎');
  log('3 担当 佐藤 花子 → 鈴木 一郎: E001 の行', e001, '備考', e001note, await h.findState(page));
  await h.replaceAllBtn(page);
  const r1 = await h.rows(page);
  const d1 = h.diff(r0, r1);
  log('  すべて置換後:', await h.findState(page), '差分数', d1.length, '担当の差分の値:', [...new Set(d1.filter(s => s.includes('.rep')).map(s => s.split(': ')[1]))], '備考の例:', d1.filter(s => s.includes('.note')).slice(0, 1));
  // 4. 佐藤 → 鈴木(候補に無い名前になるもの / 候補になるもの)
  const e008 = r1.filter(r => r.rep === 'E008').length;
  const cust = r1.filter(r => r.customer.includes('佐藤')).length;
  await h.openReplace(page, '佐藤', '鈴木');
  log('4 佐藤 → 鈴木: E008 の行', e008, '取引先に 佐藤', cust, await h.findState(page));
  await h.replaceAllBtn(page);
  const r2 = await h.rows(page);
  const d2 = h.diff(r1, r2);
  log('  すべて置換後:', await h.findState(page), '担当の差分:', [...new Set(d2.filter(s => s.includes('.rep')).map(s => s.split(': ')[1]))], d2.filter(s => s.includes('.rep')).length, '取引先:', d2.filter(s => s.includes('.customer')).length);
  await h.shot(page, 'b-rep-after');
  // 5. 候補に無い値 E099 → E001(値) 
  await h.openReplace(page, 'E099', 'E001');
  log('5 E099 → E001:', await h.findState(page));
  await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  const r3 = await h.rows(page);
  log('  置換後:', await h.findState(page), h.diff(r2, r3));
  await page.keyboard.press('Control+z'); // 欄の中: ネイティブ
  // 6. 状態: 保留 → 受付 / キャンセル → 取消
  await h.openReplace(page, '保留', '受付');
  log('6 保留 → 受付:', await h.findState(page));
  await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  const r4 = await h.rows(page);
  log('  置換後:', await h.findState(page), h.diff(r3, r4));
  await h.openReplace(page, 'キャンセル', '取消');
  log('7 キャンセル → 取消:', await h.findState(page));
  await h.replaceAllBtn(page);
  const r5 = await h.rows(page);
  log('  すべて置換後:', await h.findState(page), h.diff(r4, r5).length);
  await h.shot(page, 'b-status-skip');
  // 8. 部分一致で候補の名前になる: 「保」→「受」? 保留→受留 は候補に無い。 「手配中」の「手配」→「出荷」= 出荷中(無い)
  // 9. 空文字への置換: 「 さくら」→「」= 山本 (候補に無い)
  log('logs:', logs);
  await browser.close();
})();
